import { z } from 'zod';
import {
	createAuthMissingError,
	createApiError,
} from '../utils/error.util.js';
import { Logger } from '../utils/logger.util.js';
import {
	fetchAtlassian,
	getAtlassianCredentials,
} from '../utils/transport.util.js';
import { validatePageSize } from '../utils/pagination.util.js';
import {
	ListPipelinesParamsSchema,
	GetPipelineParamsSchema,
	ListPipelineStepsParamsSchema,
	PipelinesResponseSchema,
	PipelineSchema,
	PipelineStepsResponseSchema,
	type ListPipelinesParams,
	type GetPipelineParams,
	type ListPipelineStepsParams,
	type Pipeline,
	type PipelinesResponse,
	type PipelineStepsResponse,
} from './vendor.atlassian.pipelines.types.js';

/**
 * Base API path for Bitbucket REST API v2
 * @see https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pipelines/
 * @constant {string}
 */
const API_PATH = '/2.0';

/**
 * @namespace VendorAtlassianPipelinesService
 * @description Service for interacting with Bitbucket Pipelines API.
 * Provides methods for listing pipelines, retrieving pipeline details, and listing pipeline steps.
 * All methods require valid Atlassian credentials configured in the environment.
 */

// Create a contextualized logger for this file
const serviceLogger = Logger.forContext(
	'services/vendor.atlassian.pipelines.service.ts',
);

// Log service initialization
serviceLogger.debug('Bitbucket pipelines service initialized');

/**
 * List pipelines for a repository
 * @param {ListPipelinesParams} params - Parameters for listing pipelines
 * @returns {Promise<PipelinesResponse>} Response containing pipelines
 * @example
 * ```typescript
 * // List all pipelines for a repository
 * const response = await list({
 *   workspace: 'myworkspace',
 *   repo_slug: 'my-repo',
 *   state: 'COMPLETED',
 *   result: 'FAILED'
 * });
 * ```
 */
async function list(params: ListPipelinesParams): Promise<PipelinesResponse> {
	const methodLogger = Logger.forContext(
		'services/vendor.atlassian.pipelines.service.ts',
		'list',
	);
	methodLogger.debug('Listing Bitbucket pipelines with params:', params);

	// Validate params with Zod
	try {
		ListPipelinesParamsSchema.parse(params);
	} catch (error) {
		if (error instanceof z.ZodError) {
			methodLogger.error(
				'Invalid parameters provided to list pipelines:',
				error.format(),
			);
			throw createApiError(
				`Invalid parameters: ${error.issues.map((e) => e.message).join(', ')}`,
				400,
				error,
			);
		}
		throw error;
	}

	const credentials = getAtlassianCredentials();
	if (!credentials) {
		throw createAuthMissingError(
			'Atlassian credentials are required for this operation',
		);
	}

	// Construct query parameters
	const queryParams = new URLSearchParams();

	// Add optional query parameters
	if (params.state) {
		queryParams.set('state', params.state);
	}
	if (params.result) {
		queryParams.set('result', params.result);
	}
	if (params.target_branch) {
		queryParams.set('target.branch', params.target_branch);
	}
	if (params.sort) {
		queryParams.set('sort', params.sort);
	}

	// Validate and enforce page size limits
	const validatedPagelen = validatePageSize(params.pagelen, 'listPipelines');
	queryParams.set('pagelen', validatedPagelen.toString());

	if (params.page) {
		queryParams.set('page', params.page.toString());
	}

	const queryString = queryParams.toString()
		? `?${queryParams.toString()}`
		: '';
	const path = `${API_PATH}/repositories/${params.workspace}/${params.repo_slug}/pipelines${queryString}`;

	methodLogger.debug(`Sending request to: ${path}`);
	try {
		const rawData = await fetchAtlassian(credentials, path);

		// Validate response with Zod schema
		try {
			const validatedData = PipelinesResponseSchema.parse(rawData);
			methodLogger.debug(
				`Successfully retrieved ${validatedData.values?.length || 0} pipelines`,
			);
			return validatedData;
		} catch (error) {
			methodLogger.error('Failed to validate pipelines response', error);
			if (error instanceof z.ZodError) {
				throw createApiError(
					`Invalid response format from Bitbucket API: ${error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
					500,
					error,
				);
			}
			throw error;
		}
	} catch (error) {
		methodLogger.error('Failed to list pipelines', error);
		throw error;
	}
}

/**
 * Get details of a specific pipeline
 * @param {GetPipelineParams} params - Parameters including workspace, repo, and pipeline UUID
 * @returns {Promise<Pipeline>} Pipeline details
 * @example
 * ```typescript
 * const pipeline = await get({
 *   workspace: 'myworkspace',
 *   repo_slug: 'my-repo',
 *   pipeline_uuid: '13906'
 * });
 * ```
 */
async function get(params: GetPipelineParams): Promise<Pipeline> {
	const methodLogger = Logger.forContext(
		'services/vendor.atlassian.pipelines.service.ts',
		'get',
	);
	methodLogger.debug('Getting Bitbucket pipeline with params:', params);

	// Validate params with Zod
	try {
		GetPipelineParamsSchema.parse(params);
	} catch (error) {
		if (error instanceof z.ZodError) {
			methodLogger.error(
				'Invalid parameters provided to get pipeline:',
				error.format(),
			);
			throw createApiError(
				`Invalid parameters: ${error.issues.map((e) => e.message).join(', ')}`,
				400,
				error,
			);
		}
		throw error;
	}

	const credentials = getAtlassianCredentials();
	if (!credentials) {
		throw createAuthMissingError(
			'Atlassian credentials are required for this operation',
		);
	}

	const path = `${API_PATH}/repositories/${params.workspace}/${params.repo_slug}/pipelines/${params.pipeline_uuid}`;

	methodLogger.debug(`Sending request to: ${path}`);
	try {
		const rawData = await fetchAtlassian(credentials, path);

		// Validate response with Zod schema
		try {
			const validatedData = PipelineSchema.parse(rawData);
			methodLogger.debug(
				`Successfully retrieved pipeline #${validatedData.build_number}`,
			);
			return validatedData;
		} catch (error) {
			methodLogger.error('Failed to validate pipeline response', error);
			if (error instanceof z.ZodError) {
				throw createApiError(
					`Invalid response format from Bitbucket API: ${error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
					500,
					error,
				);
			}
			throw error;
		}
	} catch (error) {
		methodLogger.error('Failed to get pipeline', error);
		throw error;
	}
}

/**
 * List steps for a specific pipeline
 * @param {ListPipelineStepsParams} params - Parameters including workspace, repo, and pipeline UUID
 * @returns {Promise<PipelineStepsResponse>} Response containing pipeline steps
 * @example
 * ```typescript
 * const steps = await listSteps({
 *   workspace: 'myworkspace',
 *   repo_slug: 'my-repo',
 *   pipeline_uuid: '13906'
 * });
 * ```
 */
async function listSteps(
	params: ListPipelineStepsParams,
): Promise<PipelineStepsResponse> {
	const methodLogger = Logger.forContext(
		'services/vendor.atlassian.pipelines.service.ts',
		'listSteps',
	);
	methodLogger.debug('Listing pipeline steps with params:', params);

	// Validate params with Zod
	try {
		ListPipelineStepsParamsSchema.parse(params);
	} catch (error) {
		if (error instanceof z.ZodError) {
			methodLogger.error(
				'Invalid parameters provided to list pipeline steps:',
				error.format(),
			);
			throw createApiError(
				`Invalid parameters: ${error.issues.map((e) => e.message).join(', ')}`,
				400,
				error,
			);
		}
		throw error;
	}

	const credentials = getAtlassianCredentials();
	if (!credentials) {
		throw createAuthMissingError(
			'Atlassian credentials are required for this operation',
		);
	}

	// Construct query parameters
	const queryParams = new URLSearchParams();

	// Validate and enforce page size limits
	const validatedPagelen = validatePageSize(
		params.pagelen,
		'listPipelineSteps',
	);
	queryParams.set('pagelen', validatedPagelen.toString());

	if (params.page) {
		queryParams.set('page', params.page.toString());
	}

	const queryString = queryParams.toString()
		? `?${queryParams.toString()}`
		: '';
	const path = `${API_PATH}/repositories/${params.workspace}/${params.repo_slug}/pipelines/${params.pipeline_uuid}/steps/${queryString}`;

	methodLogger.debug(`Sending request to: ${path}`);
	try {
		const rawData = await fetchAtlassian(credentials, path);

		// Validate response with Zod schema
		try {
			const validatedData = PipelineStepsResponseSchema.parse(rawData);
			methodLogger.debug(
				`Successfully retrieved ${validatedData.values?.length || 0} pipeline steps`,
			);
			return validatedData;
		} catch (error) {
			methodLogger.error(
				'Failed to validate pipeline steps response',
				error,
			);
			if (error instanceof z.ZodError) {
				throw createApiError(
					`Invalid response format from Bitbucket API: ${error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
					500,
					error,
				);
			}
			throw error;
		}
	} catch (error) {
		methodLogger.error('Failed to list pipeline steps', error);
		throw error;
	}
}

// Export the service functions
export default {
	list,
	get,
	listSteps,
};
