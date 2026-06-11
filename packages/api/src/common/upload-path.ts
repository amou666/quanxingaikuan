import { isAbsolute, join } from 'path';

const PROJECT_ROOT = join(__dirname, '../../../../');

export const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? (isAbsolute(process.env.UPLOAD_DIR) ? process.env.UPLOAD_DIR : join(PROJECT_ROOT, process.env.UPLOAD_DIR))
  : join(PROJECT_ROOT, 'uploads');
