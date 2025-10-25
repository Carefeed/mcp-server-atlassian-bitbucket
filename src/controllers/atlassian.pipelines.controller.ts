import { ControllerResponse } from '../types/common.types.js';
import {
	ListPipelinesToolArgsType,
	GetPipelineToolArgsType,
	ListPipelineStepsToolArgsType,
} from '../tools/atlassian.pipelines.types.js';
import atlassianPipelinesService from '../services/vendor.atlassian.pipelines.service.js';
import { Logger } from '../utils/logger.util.js';
import {
	formatDate,
	formatUrl,
	formatSeparator,
	formatHeading,
	formatPagination,
} from '../utils/formatter.util.js';
import {
	extractPaginationInfo,
	PaginationType,
} from '../utils/pagination.util.js';
import { handleControllerError } from '../utils/error-handler.util.js';
import {
	Pipeline,
	PipelineStep,
} from '../services/vendor.atlassian.pipelines.types.js';

const DEFAULT_PAGE_SIZE = 25;
const DEFAULT_WORKSPACE = process.env.BITBUCKET_DEFAULT_WORKSPACE;

/**
 * Get default workspace from environment or first workspace
 */
async function getDefaultWorkspace(): Promise<string | null> {
	if (DEFAULT_WORKSPACE) {
		return DEFAULT_WORKSPACE;
	}
	// If no default, caller will need to provide one
	return null;
}

/**
 * Format a single pipeline as markdown
 */
function formatPipeline(pipeline: Pipeline, detailed = false): string {
	const lines: string[] = [];

	if (detailed) {
		lines.push(formatHeading(`Pipeline #${pipeline.build_number}`, 2));
		lines.push('');
	} else {
		lines.push(`### Pipeline #${pipeline.build_number}`);
	}

	// Status information
	const state = pipeline.state?.name || 'UNKNOWN';
	const result = pipeline.state?.result?.name;
	const statusEmoji =
		result === 'SUCCESSFUL'
			? '✅'
			: result === 'FAILED'
				? '❌'
				: state === 'IN_PROGRESS'
					? '🔄'
					: '⏸️';

	lines.push(`**Status:** ${statusEmoji} ${state}${result ? ` - ${result}` : ''}`);

	// Branch and commit
	if (pipeline.target?.ref_name) {
		lines.push(`**Branch:** ${pipeline.target.ref_name}`);
	}

	if (pipeline.target?.commit?.hash) {
		const commitHash = pipeline.target.commit.hash.substring(0, 8);
		lines.push(`**Commit:** ${commitHash}`);

		if (pipeline.target.commit.message && detailed) {
			lines.push(
				`**Commit Message:** ${pipeline.target.commit.message}`,
			);
		}
	}

	// Timing information
	lines.push(`**Created:** ${formatDate(pipeline.created_on)}`);

	if (pipeline.completed_on) {
		lines.push(`**Completed:** ${formatDate(pipeline.completed_on)}`);

		// Calculate duration if both timestamps are available
		if (pipeline.created_on) {
			const duration =
				new Date(pipeline.completed_on).getTime() -
				new Date(pipeline.created_on).getTime();
			const durationMinutes = Math.floor(duration / 60000);
			const durationSeconds = Math.floor((duration % 60000) / 1000);
			lines.push(
				`**Duration:** ${durationMinutes}m ${durationSeconds}s`,
			);
		}
	}

	if (pipeline.build_seconds_used && detailed) {
		lines.push(
			`**Build Seconds Used:** ${pipeline.build_seconds_used}s`,
		);
	}

	// Creator information
	if (pipeline.creator?.display_name && detailed) {
		lines.push(`**Created By:** ${pipeline.creator.display_name}`);
	}

	// Trigger information
	if (pipeline.trigger?.name && detailed) {
		lines.push(`**Trigger:** ${pipeline.trigger.name}`);
	}

	// Links
	if (pipeline.links?.self?.href) {
		const pipelineUrl = pipeline.links.self.href.replace(
			'/api.bitbucket.org/2.0/',
			'/bitbucket.org/',
		);
		lines.push(`**URL:** ${formatUrl(pipelineUrl)}`);
	}

	return lines.join('\n');
}

/**
 * Format a list of pipelines as markdown
 */
function formatPipelinesList(pipelines: Pipeline[]): string {
	if (!pipelines || pipelines.length === 0) {
		return 'No pipelines found.';
	}

	const lines: string[] = [];
	lines.push(formatHeading('Bitbucket Pipelines', 1));
	lines.push('');

	pipelines.forEach((pipeline, index) => {
		if (index > 0) {
			lines.push('');
			lines.push(formatSeparator());
			lines.push('');
		}
		lines.push(formatPipeline(pipeline, false));
	});

	return lines.join('\n');
}

/**
 * Format a single pipeline step as markdown
 */
function formatPipelineStep(step: PipelineStep): string {
	const lines: string[] = [];

	// Status emoji
	const result = step.state?.result?.name;
	const statusEmoji =
		result === 'SUCCESSFUL'
			? '✅'
			: result === 'FAILED'
				? '❌'
				: result === 'SKIPPED'
					? '⏭️'
					: result === 'NOT_RUN'
						? '⚪'
						: step.state?.name === 'IN_PROGRESS'
							? '🔄'
							: '⏸️';

	lines.push(`### ${statusEmoji} ${step.name}`);
	lines.push('');
	lines.push(`**State:** ${step.state?.name || 'UNKNOWN'}`);

	if (result) {
		lines.push(`**Result:** ${result}`);
	}

	// Timing information
	if (step.started_on) {
		lines.push(`**Started:** ${formatDate(step.started_on)}`);
	}

	if (step.completed_on) {
		lines.push(`**Completed:** ${formatDate(step.completed_on)}`);
	}

	if (step.duration_in_seconds) {
		const minutes = Math.floor(step.duration_in_seconds / 60);
		const seconds = step.duration_in_seconds % 60;
		lines.push(`**Duration:** ${minutes}m ${seconds}s`);
	}

	// Additional details
	if (step.image?.name) {
		lines.push(`**Image:** ${step.image.name}`);
	}

	if (step.run_number) {
		lines.push(`**Run Number:** ${step.run_number}`);
	}

	// Note about logs
	lines.push('');
	lines.push(
		'> **Note:** Bitbucket API v2 does not expose step logs programmatically. View logs in the Bitbucket UI.',
	);

	return lines.join('\n');
}

/**
 * Format a list of pipeline steps as markdown
 */
function formatPipelineStepsList(steps: PipelineStep[]): string {
	if (!steps || steps.length === 0) {
		return 'No pipeline steps found.';
	}

	const lines: string[] = [];
	lines.push(formatHeading('Pipeline Steps', 1));
	lines.push('');

	steps.forEach((step, index) => {
		if (index > 0) {
			lines.push('');
			lines.push(formatSeparator());
			lines.push('');
		}
		lines.push(formatPipelineStep(step));
	});

	return lines.join('\n');
}

/**
 * List Bitbucket pipelines with optional filtering
 */
async function list(
	options: ListPipelinesToolArgsType,
): Promise<ControllerResponse> {
	const methodLogger = Logger.forContext(
		'controllers/atlassian.pipelines.controller.ts',
		'list',
	);

	try {
		// Apply defaults
		const mergedOptions = {
			...options,
			limit: options.limit || DEFAULT_PAGE_SIZE,
		};

		// Handle optional workspaceSlug
		if (!mergedOptions.workspaceSlug) {
			const defaultWorkspace = await getDefaultWorkspace();
			if (!defaultWorkspace) {
				throw new Error(
					'Could not determine a default workspace. Please provide a workspaceSlug.',
				);
			}
			mergedOptions.workspaceSlug = defaultWorkspace;
		}

		const { workspaceSlug, repoSlug } = mergedOptions;

		if (!workspaceSlug || !repoSlug) {
			throw new Error('Workspace slug and repository slug are required');
		}

		methodLogger.debug(
			`Listing pipelines for ${workspaceSlug}/${repoSlug}...`,
			mergedOptions,
		);

		// Map to service parameters
		const serviceParams = {
			workspace: workspaceSlug,
			repo_slug: repoSlug,
			pagelen: mergedOptions.limit,
			page: mergedOptions.cursor
				? parseInt(mergedOptions.cursor, 10)
				: undefined,
			state: mergedOptions.state,
			result: mergedOptions.result,
			target_branch: mergedOptions.branch,
			sort: mergedOptions.sort || '-created_on', // Most recent first
		};

		const pipelinesData =
			await atlassianPipelinesService.list(serviceParams);

		// Extract pagination
		const pagination = extractPaginationInfo(
			pipelinesData,
			PaginationType.PAGE,
		);

		// Format output
		let finalContent = formatPipelinesList(pipelinesData.values || []);

		// Add pagination if available
		if (
			pagination &&
			(pagination.hasMore || pagination.count !== undefined)
		) {
			finalContent += '\n\n' + formatPagination(pagination);
		}

		return { content: finalContent };
	} catch (error) {
		methodLogger.error('Failed to list pipelines', error);
		throw handleControllerError(error, {
			entityType: 'Pipelines',
			operation: 'listing',
			source: 'controllers/atlassian.pipelines.controller.ts@list',
			additionalInfo: { options },
		});
	}
}

/**
 * Get detailed information about a specific pipeline
 */
async function get(
	options: GetPipelineToolArgsType,
): Promise<ControllerResponse> {
	const methodLogger = Logger.forContext(
		'controllers/atlassian.pipelines.controller.ts',
		'get',
	);

	try {
		// Handle optional workspaceSlug
		const workspaceSlug =
			options.workspaceSlug || (await getDefaultWorkspace());
		if (!workspaceSlug) {
			throw new Error(
				'Could not determine a default workspace. Please provide a workspaceSlug.',
			);
		}

		const { repoSlug, pipelineId } = options;

		if (!repoSlug || !pipelineId) {
			throw new Error(
				'Repository slug and pipeline ID are required',
			);
		}

		methodLogger.debug(
			`Getting pipeline ${pipelineId} for ${workspaceSlug}/${repoSlug}...`,
		);

		const pipeline = await atlassianPipelinesService.get({
			workspace: workspaceSlug,
			repo_slug: repoSlug,
			pipeline_uuid: pipelineId,
		});

		const content = formatPipeline(pipeline, true);

		return { content };
	} catch (error) {
		methodLogger.error('Failed to get pipeline', error);
		throw handleControllerError(error, {
			entityType: 'Pipeline',
			operation: 'retrieving',
			source: 'controllers/atlassian.pipelines.controller.ts@get',
			additionalInfo: { options },
		});
	}
}

/**
 * List steps for a specific pipeline
 */
async function listSteps(
	options: ListPipelineStepsToolArgsType,
): Promise<ControllerResponse> {
	const methodLogger = Logger.forContext(
		'controllers/atlassian.pipelines.controller.ts',
		'listSteps',
	);

	try {
		// Apply defaults
		const mergedOptions = {
			...options,
			limit: options.limit || DEFAULT_PAGE_SIZE,
		};

		// Handle optional workspaceSlug
		const workspaceSlug =
			mergedOptions.workspaceSlug || (await getDefaultWorkspace());
		if (!workspaceSlug) {
			throw new Error(
				'Could not determine a default workspace. Please provide a workspaceSlug.',
			);
		}

		const { repoSlug, pipelineId } = mergedOptions;

		if (!repoSlug || !pipelineId) {
			throw new Error(
				'Repository slug and pipeline ID are required',
			);
		}

		methodLogger.debug(
			`Listing steps for pipeline ${pipelineId} in ${workspaceSlug}/${repoSlug}...`,
		);

		const stepsData = await atlassianPipelinesService.listSteps({
			workspace: workspaceSlug,
			repo_slug: repoSlug,
			pipeline_uuid: pipelineId,
			pagelen: mergedOptions.limit,
			page: mergedOptions.cursor
				? parseInt(mergedOptions.cursor, 10)
				: undefined,
		});

		let steps = stepsData.values || [];

		// Filter by step name pattern if provided
		if (mergedOptions.stepNamePattern) {
			const pattern = new RegExp(
				mergedOptions.stepNamePattern,
				'i',
			);
			steps = steps.filter((step) => pattern.test(step.name));
		}

		// Extract pagination
		const pagination = extractPaginationInfo(
			stepsData,
			PaginationType.PAGE,
		);

		// Format output
		let finalContent = formatPipelineStepsList(steps);

		// Add pagination if available
		if (
			pagination &&
			(pagination.hasMore || pagination.count !== undefined)
		) {
			finalContent += '\n\n' + formatPagination(pagination);
		}

		return { content: finalContent };
	} catch (error) {
		methodLogger.error('Failed to list pipeline steps', error);
		throw handleControllerError(error, {
			entityType: 'Pipeline Steps',
			operation: 'listing',
			source: 'controllers/atlassian.pipelines.controller.ts@listSteps',
			additionalInfo: { options },
		});
	}
}

// Export controller functions
export default {
	list,
	get,
	listSteps,
};
