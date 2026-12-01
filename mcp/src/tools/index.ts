import { Tool } from '@/types/tool';
import * as gallery_tools from '@/tools/gallery';

export const tools: Tool<any>[] = [
	gallery_tools.gallery_search,
	gallery_tools.fetch_categories,
	gallery_tools.fetch_tags,
	gallery_tools.fetch_materials,
	gallery_tools.gallery_details,
	gallery_tools.cad_download,
	gallery_tools.image_download,
];
