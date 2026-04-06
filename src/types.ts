export type AppState = 'HOME' | 'CAMERA' | 'LOADING' | 'RESULT';

export interface AppData {
  name: string;
  imageBlob: Blob | null;
  finalImageUri: string | null;
}
