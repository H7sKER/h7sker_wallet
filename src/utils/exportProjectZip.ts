import JSZip from 'jszip';
import packageJson from '../../package.json';
import { buildDetailedPackageJson, getAndroidProjectFiles } from './androidProjectTemplates';

export interface ProjectZipResult {
  fileCount: number;
  sizeBytes: number;
}

export async function downloadH7SKERProjectZip(): Promise<ProjectZipResult> {
  const zip = new JSZip();
  const projectFiles = getAndroidProjectFiles();

  zip.file('package.json', buildDetailedPackageJson(JSON.stringify(packageJson)));
  for (const file of projectFiles) {
    zip.file(file.path, file.content, { unixPermissions: file.executable ? 0o755 : 0o644 });
  }

  const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(archive);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'H7SKER-Android-APK-Project.zip';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { fileCount: projectFiles.length + 1, sizeBytes: archive.size };
}
