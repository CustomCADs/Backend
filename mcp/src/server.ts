import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Tool } from '@/types/tool';
import { tools } from '@/tools';

export const startServer = async () => {
	const server = new McpServer({ name: 'customcads', version: '0.1.0' });
	tools.forEach((tool: Tool) =>
		server.registerTool(tool.name, tool.config, tool.callback),
	);

	const transport = new StdioServerTransport();
	await server.connect(transport);
};
