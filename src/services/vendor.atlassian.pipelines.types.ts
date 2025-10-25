import { z } from 'zod';

/**
 * Bitbucket Pipeline API Types
 * Based on: https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pipelines/
 */

/**
 * Pipeline state enum
 */
export const PipelineStateSchema = z.enum([
	'PENDING',
	'IN_PROGRESS',
	'COMPLETED',
]);

/**
 * Pipeline result enum (for completed pipelines)
 */
export const PipelineResultSchema = z.enum([
	'SUCCESSFUL',
	'FAILED',
	'STOPPED',
	'ERROR',
	'EXPIRED',
]);

/**
 * Pipeline step state
 */
export const StepStateSchema = z.enum([
	'PENDING',
	'IN_PROGRESS',
	'COMPLETED',
	'PAUSED',
]);

/**
 * Pipeline step result (for completed steps)
 */
export const StepResultSchema = z.enum([
	'SUCCESSFUL',
	'FAILED',
	'STOPPED',
	'SKIPPED',
	'ERROR',
	'NOT_RUN',
]);

/**
 * Parameters for listing pipelines
 */
export const ListPipelinesParamsSchema = z.object({
	workspace: z.string(),
	repo_slug: z.string(),
	state: PipelineStateSchema.optional(),
	result: PipelineResultSchema.optional(),
	target_branch: z.string().optional(),
	sort: z.string().optional(),
	pagelen: z.number().optional(),
	page: z.number().optional(),
});

export type ListPipelinesParams = z.infer<typeof ListPipelinesParamsSchema>;

/**
 * Parameters for getting a specific pipeline
 */
export const GetPipelineParamsSchema = z.object({
	workspace: z.string(),
	repo_slug: z.string(),
	pipeline_uuid: z.string(),
});

export type GetPipelineParams = z.infer<typeof GetPipelineParamsSchema>;

/**
 * Parameters for listing pipeline steps
 */
export const ListPipelineStepsParamsSchema = z.object({
	workspace: z.string(),
	repo_slug: z.string(),
	pipeline_uuid: z.string(),
	pagelen: z.number().optional(),
	page: z.number().optional(),
});

export type ListPipelineStepsParams = z.infer<
	typeof ListPipelineStepsParamsSchema
>;

/**
 * Pipeline schema
 */
export const PipelineSchema = z.object({
	uuid: z.string(),
	build_number: z.number(),
	creator: z
		.object({
			display_name: z.string().optional(),
			nickname: z.string().optional(),
			uuid: z.string().optional(),
		})
		.optional(),
	repository: z
		.object({
			full_name: z.string(),
			name: z.string(),
		})
		.optional(),
	target: z.object({
		ref_type: z.string().optional(),
		ref_name: z.string().optional(),
		selector: z
			.object({
				type: z.string(),
			})
			.optional(),
		commit: z
			.object({
				hash: z.string(),
				message: z.string().optional(),
			})
			.optional(),
	}),
	trigger: z
		.object({
			name: z.string(),
			type: z.string().optional(),
		})
		.optional(),
	state: z.object({
		name: PipelineStateSchema,
		type: z.string().optional(),
		result: z
			.object({
				name: PipelineResultSchema,
			})
			.optional(),
		stage: z
			.object({
				name: z.string().optional(),
			})
			.optional(),
	}),
	created_on: z.string(),
	completed_on: z.string().optional(),
	build_seconds_used: z.number().optional(),
	links: z
		.object({
			self: z
				.object({
					href: z.string(),
				})
				.optional(),
			steps: z
				.object({
					href: z.string(),
				})
				.optional(),
		})
		.optional(),
});

export type Pipeline = z.infer<typeof PipelineSchema>;

/**
 * Paginated response for listing pipelines
 */
export const PipelinesResponseSchema = z.object({
	values: z.array(PipelineSchema),
	pagelen: z.number().optional(),
	size: z.number().optional(),
	page: z.number().optional(),
	next: z.string().optional(),
	previous: z.string().optional(),
});

export type PipelinesResponse = z.infer<typeof PipelinesResponseSchema>;

/**
 * Pipeline step schema
 */
export const PipelineStepSchema = z.object({
	uuid: z.string(),
	name: z.string(),
	script_commands: z.array(z.unknown()).optional(),
	setup_commands: z.array(z.unknown()).optional(),
	state: z.object({
		name: StepStateSchema,
		type: z.string().optional(),
		result: z
			.object({
				name: StepResultSchema,
			})
			.optional(),
	}),
	image: z
		.object({
			name: z.string().optional(),
		})
		.optional(),
	trigger: z
		.object({
			type: z.string().optional(),
		})
		.optional(),
	started_on: z.string().optional(),
	completed_on: z.string().optional(),
	duration_in_seconds: z.number().optional(),
	build_seconds_used: z.number().optional(),
	run_number: z.number().optional(),
	max_time: z.number().optional(),
	links: z
		.object({
			self: z
				.object({
					href: z.string(),
				})
				.optional(),
			log: z
				.object({
					href: z.string(),
				})
				.optional(),
		})
		.optional(),
});

export type PipelineStep = z.infer<typeof PipelineStepSchema>;

/**
 * Paginated response for listing pipeline steps
 */
export const PipelineStepsResponseSchema = z.object({
	values: z.array(PipelineStepSchema),
	pagelen: z.number().optional(),
	size: z.number().optional(),
	page: z.number().optional(),
	next: z.string().optional(),
	previous: z.string().optional(),
});

export type PipelineStepsResponse = z.infer<typeof PipelineStepsResponseSchema>;
