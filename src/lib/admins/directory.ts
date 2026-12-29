// The dashboard users in Cognito
import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
  paginateListUsersInGroup,
} from "@aws-sdk/client-cognito-identity-provider";
import { ADMIN_GROUP } from "../admin-access";
import { AdminProblem } from "../members/problem";

export interface DirectoryUser {
  id: string;
  email: string;
  enabled: boolean;
  /** The user did not replace the initial password yet. */
  hasInitialPassword: boolean;
  createdAt: string;
}

export interface Directory {
  /** All users of the admin group. */
  list(): Promise<DirectoryUser[]>;
  /** Adds an admin with an initial password. Sends no email. */
  create(email: string, password: string): Promise<DirectoryUser>;
  /** Gives the user a new initial password. The old one stops. */
  resetPassword(id: string, password: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function cognitoDirectory(UserPoolId: string): Directory {
  const client = new CognitoIdentityProviderClient({});

  const remove = async (Username: string) => {
    await client.send(new AdminDeleteUserCommand({ UserPoolId, Username }));
  };

  return {
    async list() {
      const users: DirectoryUser[] = [];
      const pages = paginateListUsersInGroup(
        { client },
        { UserPoolId, GroupName: ADMIN_GROUP },
      );
      for await (const { Users = [] } of pages) {
        for (const user of Users) {
          users.push({
            id: user.Username!,
            email:
              user.Attributes?.find(({ Name }) => Name === "email")?.Value ??
              "",
            enabled: user.Enabled ?? true,
            hasInitialPassword: user.UserStatus === "FORCE_CHANGE_PASSWORD",
            createdAt: user.UserCreateDate!.toISOString(),
          });
        }
      }
      return users;
    },

    async create(email, password) {
      const { User } = await client
        .send(
          new AdminCreateUserCommand({
            UserPoolId,
            Username: email,
            TemporaryPassword: password,
            // Our own email has the password and the link
            MessageAction: "SUPPRESS",
            UserAttributes: [
              { Name: "email", Value: email },
              { Name: "email_verified", Value: "true" },
            ],
          }),
        )
        .catch((error) => {
          if (error.name === "UsernameExistsException") {
            throw new AdminProblem(
              "An account with this email exists already.",
            );
          }
          throw error;
        });
      const id = User!.Username!;
      try {
        await client.send(
          new AdminAddUserToGroupCommand({
            UserPoolId,
            Username: id,
            GroupName: ADMIN_GROUP,
          }),
        );
      } catch (error) {
        await remove(id);
        throw error;
      }
      return {
        id,
        email,
        enabled: true,
        hasInitialPassword: true,
        createdAt: User!.UserCreateDate!.toISOString(),
      };
    },

    async resetPassword(Username, Password) {
      await client.send(
        new AdminSetUserPasswordCommand({
          UserPoolId,
          Username,
          Password,
          Permanent: false,
        }),
      );
    },

    remove,
  };
}
