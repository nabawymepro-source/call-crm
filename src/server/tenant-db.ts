import { prisma } from "./prisma";

export type TenantContext = { tenantId: string; userId: string | null };

type Args = Record<string, unknown>;
type Data = Record<string, unknown>;

const GLOBAL_MODELS = new Set<string>(["Tenant", "LoginAttempt"]);

const WHERE_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "delete",
  "deleteMany",
  "upsert",
]);

const UPDATE_OPERATIONS = new Set(["update", "updateMany", "updateManyAndReturn"]);
const CREATE_OPERATIONS = new Set(["create", "createMany", "createManyAndReturn"]);

function withTenantWhere(args: Args, ctx: TenantContext): Args {
  return { ...args, where: { ...(args.where as Args | undefined), tenantId: ctx.tenantId } };
}

function stampCreate(data: Data, ctx: TenantContext): Data {
  return { ...data, tenantId: ctx.tenantId, createdById: ctx.userId, updatedById: ctx.userId };
}

function stampUpdate(data: Data, ctx: TenantContext): Data {
  const { tenantId: _ignored, ...rest } = data;
  return { ...rest, updatedById: ctx.userId };
}

function stampCreateData(data: unknown, ctx: TenantContext) {
  return Array.isArray(data) ? data.map((row) => stampCreate(row, ctx)) : stampCreate(data as Data, ctx);
}

export function scopeArgs(operation: string, rawArgs: unknown, ctx: TenantContext): Args {
  let args: Args = { ...((rawArgs as Args | undefined) ?? {}) };

  if (WHERE_OPERATIONS.has(operation)) args = withTenantWhere(args, ctx);
  if (CREATE_OPERATIONS.has(operation)) args.data = stampCreateData(args.data, ctx);
  if (UPDATE_OPERATIONS.has(operation)) args.data = stampUpdate(args.data as Data, ctx);
  if (operation === "upsert") {
    args.create = stampCreate(args.create as Data, ctx);
    args.update = stampUpdate(args.update as Data, ctx);
  }

  return args;
}

export class GlobalModelAccessError extends Error {
  constructor(model: string) {
    super(`${model} is not reachable through the tenant client`);
  }
}

export function tenantDb(ctx: TenantContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (GLOBAL_MODELS.has(model)) throw new GlobalModelAccessError(model);
          return query(scopeArgs(operation, args, ctx) as typeof args);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof tenantDb>;
