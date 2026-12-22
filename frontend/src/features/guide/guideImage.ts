import { apiUrl } from "@/lib/apiBase";

/** The address of one of the Workflow Guide's pictures. The backend keeps them (GET /api/guide-image/<file>); they are no longer files of this front end. */
export const guideImage = (file: string): string => apiUrl(`/api/guide-image/${file}`);
