import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Logger } from '../utils/logger.util.js';
import { formatErrorForMcpTool } from '../utils/error.util.js';
import {
	ListPipelinesToolArgs,
	type ListPipelinesToolArgsType,
	GetPipelineToolArgs,
	type GetPipelineToolArgsType,
	ListPipelineStepsToolArgs,
	type ListPipelineStepsToolArgsType,
} from './atlassian.pipelines.types.js';
import atlassianPipelinesController from '../controllers/atlassian.pipelines.controller.js';

// Create a contextualized logger for this file
const toolLogger = Logger.forContext('tools/atlassian.pipelines.tool.ts');

// Log tool initialization
toolLogger.debug('Bitbucket pipelines tool initialized');

/**
 * MCP Tool: List Bitbucket Pipelines
 *
 * Lists pipelines for a specific repository with optional filtering.
 * Returns a formatted markdown response with pipeline details.
 *
 * @param args - Tool arguments for filtering pipelines
 * @returns MCP response with formatted pipelines list
 * @throws Will return error message if pipeline listing fails
 */
async function listPipelines(args: Record<string, unknown>) {
	const methodLogger = Logger.forContext(
		'tools/atlassian.pipelines.tool.ts',
		'listPipelines',
	);
	methodLogger.debug('Listing Bitbucket pipelines with filters:', args);

	try {
		const result = await atlassianPipelinesController.list(
			args as ListPipelinesToolArgsType,
		);

		methodLogger.debug(
			'Successfully retrieved pipelines from controller',
		);

		return {
			content: [
				{
					type: 'text' as const,
					text: result.content,
				},
			],
		};
	} catch (error) {
		methodLogger.error('Failed to list pipelines', error);
		return formatErrorForMcpTool(error);
	}
}

/**
 * MCP Tool: Get Bitbucket Pipeline Details
 *
 * Retrieves detailed information about a specific pipeline.
 * Returns a formatted markdown response with pipeline details.
 *
 * @param args - Tool arguments containing workspace, repository, and pipeline identifiers
 * @returns MCP response with formatted pipeline details
 * @throws Will return error message if pipeline retrieval fails
 */
async function getPipeline(args: Record<string, unknown>) {
	const methodLogger = Logger.forContext(
		'tools/atlassian.pipelines.tool.ts',
		'getPipeline',
	);
	methodLogger.debug('Getting Bitbucket pipeline details:', args);

	try {
		const result = await atlassianPipelinesController.get(
			args as GetPipelineToolArgsType,
		);

		methodLogger.debug(
			'Successfully retrieved pipeline details from controller',
		);

		return {
			content: [
				{
					type: 'text' as const,
					text: result.content,
				},
			],
		};
	} catch (error) {
		methodLogger.error('Failed to get pipeline', error);
		return formatErrorForMcpTool(error);
	}
}

/**
 * MCP Tool: List Bitbucket Pipeline Steps
 *
 * Lists steps for a specific pipeline with optional filtering.
 * Returns a formatted markdown response with step details.
 *
 * @param args - Tool arguments containing workspace, repository, pipeline, and step filter
 * @returns MCP response with formatted pipeline steps list
 * @throws Will return error message if step listing fails
 */
async function listPipelineSteps(args: Record<string, unknown>) {
	const methodLogger = Logger.forContext(
		'tools/atlassian.pipelines.tool.ts',
		'listPipelineSteps',
	);
	methodLogger.debug('Listing Bitbucket pipeline steps:', args);

	try {
		const result = await atlassianPipelinesController.listSteps(
			args as ListPipelineStepsToolArgsType,
		);

		methodLogger.debug(
			'Successfully retrieved pipeline steps from controller',
		);

		return {
			content: [
				{
					type: 'text' as const,
					text: result.content,
				},
			],
		};
	} catch (error) {
		methodLogger.error('Failed to list pipeline steps', error);
		return formatErrorForMcpTool(error);
	}
}

/**
 * Register all pipeline-related tools with the MCP server
 * @param server - MCP server instance to register tools with
 */
function registerTools(server: McpServer) {
	const methodLogger = Logger.forContext(
		'tools/atlassian.pipelines.tool.ts',
		'registerTools',
	);

	// List Pipelines
	server.tool(
		'bb_list_pipelines',
		'Lists pipelines for a repository. Returns build number, status, branch, commit, and timing information. Can filter by state (PENDING, IN_PROGRESS, COMPLETED), result (SUCCESSFUL, FAILED, etc.), or branch name. Supports pagination.',
		ListPipelinesToolArgs.shape,
		listPipelines,
	);

	methodLogger.debug('Registered tool: bb_list_pipelines');

	// Get Pipeline
	server.tool(
		'bb_get_pipeline',
		'Retrieves detailed information about a specific pipeline including status, branch, commit details, duration, creator, and trigger information. Use the pipeline ID (build number) from bb_list_pipelines.',
		GetPipelineToolArgs.shape,
		getPipeline,
	);

	methodLogger.debug('Registered tool: bb_get_pipeline');

	// List Pipeline Steps
	server.tool(
		'bb_list_pipeline_steps',
		'Lists steps for a specific pipeline including step name, state, result, duration, and timing information. Can filter steps by name pattern (regex). Note: Bitbucket API does not expose step logs programmatically - logs must be viewed in the UI.',
		ListPipelineStepsToolArgs.shape,
		listPipelineSteps,
	);

	methodLogger.debug('Registered tool: bb_list_pipeline_steps');

	methodLogger.info('All Bitbucket pipeline tools registered successfully');
}

// Export the register function
export default {
	registerTools,
};
