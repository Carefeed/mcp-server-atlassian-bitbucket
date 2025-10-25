import { z } from 'zod';

/**
 * Common workspace and repository arguments schema
 * Workspace defaults to BITBUCKET_DEFAULT_WORKSPACE or first workspace
 */
const BaseArgs = z.object({
	workspaceSlug: z
		.string()
		.optional()
		.describe(
			'Workspace slug containing the repository. If not provided, the system will use your default workspace (either configured via BITBUCKET_DEFAULT_WORKSPACE or the first workspace in your account). Example: "myteam"',
		),
	repoSlug: z
		.string()
		.min(1)
		.describe(
			'Repository slug to get pipelines from. This must be a valid repository in the specified workspace. Example: "project-api"',
		),
});

/**
 * Schema for listing pipelines
 * GET /2.0/repositories/{workspace}/{repo_slug}/pipelines/
 */
export const ListPipelinesToolArgs = BaseArgs.extend({
	state: z
		.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED'])
		.optional()
		.describe(
			'Filter pipelines by state. Options: "PENDING" (queued), "IN_PROGRESS" (running), "COMPLETED" (finished). If omitted, returns all states.',
		),
	result: z
		.enum(['SUCCESSFUL', 'FAILED', 'STOPPED', 'ERROR', 'EXPIRED'])
		.optional()
		.describe(
			'Filter completed pipelines by result. Options: "SUCCESSFUL" (passed), "FAILED" (failed), "STOPPED" (manually stopped), "ERROR" (error), "EXPIRED" (timeout). Only applies to completed pipelines.',
		),
	branch: z
		.string()
		.optional()
		.describe(
			'Filter pipelines by branch name. Example: "master", "feature/new-login"',
		),
	limit: z
		.number()
		.min(1)
		.max(100)
		.optional()
		.describe(
			'Maximum number of items to return (1-100). Controls the response size. Defaults to 25 if omitted.',
		),
	cursor: z
		.string()
		.optional()
		.describe(
			'Pagination cursor for retrieving the next set of results. Obtained from previous response when more results are available.',
		),
	sort: z
		.string()
		.optional()
		.describe(
			'Field to sort pipelines by. Common values: "created_on" (oldest first), "-created_on" (newest first, default). Prefix with "-" for descending order.',
		),
});

export type ListPipelinesToolArgsType = z.infer<typeof ListPipelinesToolArgs>;

/**
 * Schema for getting a specific pipeline
 * GET /2.0/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}
 */
export const GetPipelineToolArgs = BaseArgs.extend({
	pipelineId: z
		.string()
		.min(1)
		.describe(
			'Pipeline ID (build number or UUID) to retrieve. Example: "13906" or "{uuid}"',
		),
});

export type GetPipelineToolArgsType = z.infer<typeof GetPipelineToolArgs>;

/**
 * Schema for listing pipeline steps
 * GET /2.0/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/
 */
export const ListPipelineStepsToolArgs = BaseArgs.extend({
	pipelineId: z
		.string()
		.min(1)
		.describe(
			'Pipeline ID (build number or UUID) to get steps from. Example: "13906" or "{uuid}"',
		),
	stepNamePattern: z
		.string()
		.optional()
		.describe(
			'Optional regex pattern to filter steps by name. Example: "PHP Test", "Build", ".*test.*"',
		),
	limit: z
		.number()
		.min(1)
		.max(100)
		.optional()
		.describe(
			'Maximum number of steps to return (1-100). Defaults to 25 if omitted.',
		),
	cursor: z
		.string()
		.optional()
		.describe(
			'Pagination cursor for retrieving the next set of results. Obtained from previous response when more results are available.',
		),
});

export type ListPipelineStepsToolArgsType = z.infer<
	typeof ListPipelineStepsToolArgs
>;
