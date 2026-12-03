import { createContext } from 'react';

/** Uploads one file for the question `fieldKey` and resolves to its id. */
export type FileUploader = (file: File, fieldKey: string) => Promise<string>;

const fakeId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Default (builder preview): nothing leaves the browser. The public form provides the real uploader. */
export const UploadContext = createContext<FileUploader>(async () => fakeId());
