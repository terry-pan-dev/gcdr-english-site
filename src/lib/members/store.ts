// The Members table: members, login emails, sessions, limits and activity.
// Each item has an `id` such as "member#..." or "session#...".
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Item {
  id: string;
  /** Seconds. DynamoDB deletes the item some time after this. */
  expiresAt?: number;
  [field: string]: unknown;
}

/** An index of the table: its name is the field that selects the items. */
export type Index = "list" | "memberId";

export interface Store {
  /** Items after their `expiresAt` count as missing. */
  get(id: string): Promise<Item | undefined>;
  /** False when an item with this id exists. */
  create(item: Item): Promise<boolean>;
  /**
   * Changes some fields. `undefined` removes a field. False: no such item, or
   * its field `version` does not have the given value.
   */
  change(
    id: string,
    fields: Record<string, unknown>,
    version?: number,
  ): Promise<boolean>;
  /** Deletes and returns the item, so that only one caller can use it. */
  take(id: string): Promise<Item | undefined>;
  /** Adds one to a counter that ends at `expiresAt`, and returns its value. */
  count(id: string, expiresAt: number): Promise<number>;
  /** Items with this value in the index, the newest `sort` first. */
  find(index: Index, value: string, limit?: number): Promise<Item[]>;
}

export const seconds = (ms = Date.now()) => Math.floor(ms / 1000);

const alive = (item?: Record<string, unknown>) =>
  item && !(typeof item.expiresAt === "number" && item.expiresAt <= seconds())
    ? (item as Item)
    : undefined;

const isConditionError = (error: unknown) =>
  (error as Error)?.name === "ConditionalCheckFailedException";

export function dynamoStore(table: string): Store {
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  });

  return {
    async get(id) {
      const { Item } = await client.send(
        new GetCommand({ TableName: table, Key: { id }, ConsistentRead: true }),
      );
      return alive(Item);
    },

    async create(item) {
      try {
        await client.send(
          new PutCommand({
            TableName: table,
            Item: item,
            ConditionExpression: "attribute_not_exists(id)",
          }),
        );
        return true;
      } catch (error) {
        if (isConditionError(error)) return false;
        throw error;
      }
    },

    async change(id, fields, version) {
      const names: Record<string, string> = {};
      const values: Record<string, unknown> = {};
      const set: string[] = [];
      const remove: string[] = [];
      Object.entries(fields).forEach(([name, value], i) => {
        names[`#f${i}`] = name;
        if (value === undefined) {
          remove.push(`#f${i}`);
        } else {
          values[`:v${i}`] = value;
          set.push(`#f${i} = :v${i}`);
        }
      });
      let condition = "attribute_exists(id)";
      if (version !== undefined) {
        condition = "#version = :version";
        names["#version"] = "version";
        values[":version"] = version;
      }
      const expression = [
        set.length > 0 && `SET ${set.join(", ")}`,
        remove.length > 0 && `REMOVE ${remove.join(", ")}`,
      ];
      try {
        await client.send(
          new UpdateCommand({
            TableName: table,
            Key: { id },
            UpdateExpression: expression.filter(Boolean).join(" "),
            ConditionExpression: condition,
            ExpressionAttributeNames: names,
            ...(Object.keys(values).length > 0 && {
              ExpressionAttributeValues: values,
            }),
          }),
        );
        return true;
      } catch (error) {
        if (isConditionError(error)) return false;
        throw error;
      }
    },

    async take(id) {
      const { Attributes } = await client.send(
        new DeleteCommand({
          TableName: table,
          Key: { id },
          ReturnValues: "ALL_OLD",
        }),
      );
      return alive(Attributes);
    },

    async count(id, expiresAt) {
      const { Attributes } = await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { id },
          UpdateExpression: "ADD #n :one SET expiresAt = :end",
          ExpressionAttributeNames: { "#n": "count" },
          ExpressionAttributeValues: { ":one": 1, ":end": expiresAt },
          ReturnValues: "UPDATED_NEW",
        }),
      );
      return Number(Attributes?.count);
    },

    async find(index, value, limit = Infinity) {
      const items: Item[] = [];
      let start: Record<string, unknown> | undefined;
      do {
        const page = await client.send(
          new QueryCommand({
            TableName: table,
            IndexName: index,
            KeyConditionExpression: "#field = :value",
            ExpressionAttributeNames: { "#field": index },
            ExpressionAttributeValues: { ":value": value },
            ScanIndexForward: false,
            ExclusiveStartKey: start,
            ...(limit !== Infinity && { Limit: limit }),
          }),
        );
        items.push(...((page.Items ?? []).filter(alive) as Item[]));
        start = page.LastEvaluatedKey;
      } while (start && items.length < limit);
      return items.slice(0, limit);
    },
  };
}

/** The same rules without a database: for tests and the local dev server. */
export function memoryStore(): Store {
  const items = new Map<string, Item>();
  return {
    get: async (id) => alive(structuredClone(items.get(id))),
    create: async (item) => {
      if (items.has(item.id)) return false;
      items.set(item.id, structuredClone(item));
      return true;
    },
    change: async (id, fields, version) => {
      const item = items.get(id);
      if (!item || (version !== undefined && item.version !== version)) {
        return false;
      }
      Object.assign(item, structuredClone(fields));
      return true;
    },
    take: async (id) => {
      const item = items.get(id);
      items.delete(id);
      return alive(item);
    },
    count: async (id, expiresAt) => {
      const count = Number(items.get(id)?.count ?? 0) + 1;
      items.set(id, { id, count, expiresAt });
      return count;
    },
    find: async (index, value, limit = Infinity) =>
      [...items.values()]
        .filter((item) => item[index] === value && alive(item))
        .sort((a, b) => String(b.sort).localeCompare(String(a.sort)))
        .slice(0, limit)
        .map((item) => structuredClone(item)),
  };
}
