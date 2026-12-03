import {
	AnySchema,
	ZodRawShapeCompat,
} from '@modelcontextprotocol/sdk/server/zod-compat';
import { ToolAnnotations } from '@modelcontextprotocol/sdk/types';
import { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp';

export type Tool<
	InputArgs extends undefined | ZodRawShapeCompat | AnySchema = undefined,
	OutputArgs extends ZodRawShapeCompat | AnySchema = ZodRawShapeCompat,
> = {
	name: string;
	config: {
		title?: string;
		description?: string;
		inputSchema?: InputArgs;
		outputSchema?: OutputArgs;
		annotations?: ToolAnnotations;
		_meta?: Record<string, unknown>;
	};
	callback: ToolCallback<InputArgs>;
};
