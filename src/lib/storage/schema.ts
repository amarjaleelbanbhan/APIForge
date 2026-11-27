import { z } from "zod";

/** Limits applied to stored and imported data. */
export const LIMITS = {
  nameLength: 64,
  /** Maximum contract length in characters (UTF-16 code units). */
  fileChars: 512 * 1024,
  filesPerProject: 200,
  projects: 100,
  importBytes: 4 * 1024 * 1024,
} as const;

const NAME = /^[A-Za-z0-9][A-Za-z0-9 ._()-]*$/;

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(LIMITS.nameLength, `Name must be at most ${LIMITS.nameLength} characters`)
  .regex(NAME, "Use letters, digits, spaces, '.', '_', '-', '(' and ')' (must start with a letter or digit)");

export const contentSchema = z.string().max(LIMITS.fileChars, `content is longer than ${(512 * 1024).toLocaleString("en-US")} characters`);

export const contractFileSchema = z.object({
  id: z.string().min(1).max(64),
  name: nameSchema,
  content: contentSchema,
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export const projectSchema = z.object({
  id: z.string().min(1).max(64),
  name: nameSchema,
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  files: z.array(contractFileSchema).max(LIMITS.filesPerProject, `a project can contain at most ${LIMITS.filesPerProject} files`),
});

export const workspaceSchema = z.object({
  version: z.literal(1),
  projects: z.array(projectSchema).max(LIMITS.projects, `the workspace can contain at most ${LIMITS.projects} projects`),
  activeProjectId: z.string().nullable(),
  activeFileId: z.string().nullable(),
});

/** Format of an exported project file. Only names and contents travel; ids are regenerated on import. */
export const projectExportSchema = z.object({
  format: z.literal("apiforge-project"),
  version: z.literal(1),
  exportedAt: z.string().optional(),
  project: z.object({
    name: nameSchema,
    files: z
      .array(z.object({ name: nameSchema, content: contentSchema }).strict())
      .max(LIMITS.filesPerProject),
  }),
});

export type ContractFile = z.infer<typeof contractFileSchema>;
export type Project = z.infer<typeof projectSchema>;
export type WorkspaceData = z.infer<typeof workspaceSchema>;
export type ProjectExport = z.infer<typeof projectExportSchema>;
