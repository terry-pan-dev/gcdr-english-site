import {
  CognitoIdentityProviderClient,
  type AdminCreateUserCommandInput,
} from "@aws-sdk/client-cognito-identity-provider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cognitoDirectory } from "../lib/admins/directory";

const answers: Record<string, unknown> = {};
const sent: { name: string; input: unknown }[] = [];

vi.stubEnv("AWS_REGION", "us-east-1");
vi.spyOn(CognitoIdentityProviderClient.prototype, "send").mockImplementation(
  async (command: any) => {
    const name = command.constructor.name;
    sent.push({ name, input: command.input });
    if (answers[name] instanceof Error) throw answers[name];
    return answers[name] ?? {};
  },
);

const failure = (name: string) => Object.assign(new Error(name), { name });
const directory = cognitoDirectory("pool");

describe("cognito directory", () => {
  beforeEach(() => {
    sent.length = 0;
    for (const name in answers) delete answers[name];
    answers.AdminCreateUserCommand = {
      User: { Username: "id-1", UserCreateDate: new Date(0) },
    };
  });

  it("creates an admin and stops the email of Cognito", async () => {
    await directory.create("a@example.com", "Password-1");
    expect(sent.map(({ name }) => name)).toEqual([
      "AdminCreateUserCommand",
      "AdminAddUserToGroupCommand",
    ]);
    const input = sent[0].input as AdminCreateUserCommandInput;
    expect(input.MessageAction).toBe("SUPPRESS");
    expect(sent[1].input).toMatchObject({
      Username: "id-1",
      GroupName: "admin",
    });
  });

  it("deletes the account when the group fails", async () => {
    answers.AdminAddUserToGroupCommand = failure("InternalErrorException");
    await expect(directory.create("a@example.com", "P")).rejects.toThrow();
    expect(sent.at(-1)).toMatchObject({
      name: "AdminDeleteUserCommand",
      input: { Username: "id-1" },
    });
  });

  it("changes no account that exists", async () => {
    answers.AdminCreateUserCommand = failure("UsernameExistsException");
    await expect(directory.create("a@example.com", "P")).rejects.toThrow(
      "exists already",
    );
    expect(sent).toHaveLength(1);
  });
});
