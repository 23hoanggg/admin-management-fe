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

// Kiem tra loi tu Better Auth; neu gap 401 thi day ve /login giong apiFetch
function checkError(
  error: { status?: number; message?: string } | null | undefined,
): void {
  if (!error) return;
  if (error.status === 401) redirectToLogin();
  throw new Error(error.message || "Request failed");
}

export async function listUsers({ currentPage, pageSize }: ListUsersParams) {
  const { data, error } = await authClient.admin.listUsers({
    query: {
      filterField: "role",
      filterValue: "user",
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      sortBy: "name",
      sortDirection: "asc",
    },
  });
  checkError(error);
  return data;
}

export async function banUser(userId: string) {
  const { data, error } = await authClient.admin.banUser({
    userId,
    banReason: "Banned by admin",
  });
  checkError(error);
  return data;
}

export async function unbanUser(userId: string) {
  const { data, error } = await authClient.admin.unbanUser({ userId });
  checkError(error);
  return data;
}

export async function impersonateUser(userId: string) {
  const { data, error } = await authClient.admin.impersonateUser({ userId });
  checkError(error);
  return data;
}

export async function stopImpersonateUser() {
  const { data, error } = await authClient.admin.stopImpersonating();
  checkError(error);
  return data;
}

export async function removeUser(userId: string) {
  const { data, error } = await authClient.admin.removeUser({ userId });
  checkError(error);
  return data;
}

export async function getUser(userId: string) {
  const { data, error } = await authClient.admin.getUser({
    query: { id: userId },
  });
  checkError(error);
  return data;
}

export async function setRole(userId: string) {
  const { data, error } = await authClient.admin.setRole({
    userId,
    role: "admin",
  });
  checkError(error);
  return data;
}

export async function updateUser(userId: string, input: UpdateUserInput) {
  const updateData: Record<string, string> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.username !== undefined) updateData.username = input.username;
  if (input.email !== undefined) updateData.email = input.email;

  if (Object.keys(updateData).length > 0) {
    const { error } = await authClient.admin.updateUser({
      userId,
      data: updateData,
    });
    checkError(error);
  }

  if (input.password && input.password.trim() !== "") {
    const { error } = await authClient.admin.setUserPassword({
      userId,
      newPassword: input.password,
    });
    checkError(error);
  }
}

export async function createUser(input: CreateUserInput) {
  const { data, error } = await authClient.admin.createUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role: input.role,
    data: { username: input.username },
  });
  checkError(error);
  return data;
}
