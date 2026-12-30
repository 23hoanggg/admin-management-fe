import { redirectToLogin } from "../api-client";
import { authClient } from "../auth-client";

export interface CreateUserInput {
  email: string;
  password: string;
  username: string;
  name: string;
  role: "user";
}

export interface UpdateUserInput {
  name?: string;
  username?: string;
  email?: string;
  password?: string;
}

export interface ListUsersParams {
  currentPage: number;
  pageSize: number;
}

interface AuthClientError {
  status?: number;
  message?: string;
}

function checkError(error: AuthClientError | null | undefined): void {
  if (!error) {
    return;
  }

  if (error.status === 401) {
    redirectToLogin();
  }

  throw new Error(error.message || "Request failed");
}

export async function listUsers(params: ListUsersParams) {
  const currentPage = params.currentPage;
  const pageSize = params.pageSize;

  const result = await authClient.admin.listUsers({
    query: {
      filterField: "role",
      filterValue: "user",
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      sortBy: "name",
      sortDirection: "asc",
    },
  });
  checkError(result.error);
  return result.data;
}

export async function banUser(userId: string) {
  const result = await authClient.admin.banUser({
    userId: userId,
    banReason: "Banned by admin",
  });
  checkError(result.error);
  return result.data;
}

export async function unbanUser(userId: string) {
  const result = await authClient.admin.unbanUser({
    userId: userId,
  });
  checkError(result.error);
  return result.data;
}

export async function impersonateUser(userId: string) {
  const result = await authClient.admin.impersonateUser({
    userId: userId,
  });
  checkError(result.error);
  return result.data;
}

export async function stopImpersonateUser() {
  const result = await authClient.admin.stopImpersonating();
  checkError(result.error);
  return result.data;
}

export async function removeUser(userId: string) {
  const result = await authClient.admin.removeUser({
    userId: userId,
  });
  checkError(result.error);
  return result.data;
}

export async function updateUser(userId: string, input: UpdateUserInput) {
  const updateData: Record<string, string> = {};
  if (input.name !== undefined) {
    updateData.name = input.name;
  }
  if (input.username !== undefined) {
    updateData.username = input.username;
  }
  if (input.email !== undefined) {
    updateData.email = input.email;
  }

  if (Object.keys(updateData).length > 0) {
    const updateResult = await authClient.admin.updateUser({
      userId: userId,
      data: updateData,
    });
    checkError(updateResult.error);
  }

  if (input.password) {
    const passwordResult = await authClient.admin.setUserPassword({
      userId: userId,
      newPassword: input.password,
    });
    checkError(passwordResult.error);
  }
}

export async function createUser(input: CreateUserInput) {
  const result = await authClient.admin.createUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role: input.role,
    data: { username: input.username },
  });
  checkError(result.error);
  return result.data;
}
