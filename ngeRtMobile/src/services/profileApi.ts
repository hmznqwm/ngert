import * as ImageManipulator from 'expo-image-manipulator';
import { ProfileAssetType, RtProfile, SaveProfilePayload } from '../types/profileTypes';
import { cleanAndCropProfilePng } from './imageCleanService';
import { getLocalProfile, saveLocalProfile } from './localDatabase';

export async function fetchProfile(): Promise<RtProfile | null> {
  return getLocalProfile();
}

export async function saveProfile(payload: SaveProfilePayload): Promise<RtProfile> {
  return saveLocalProfile(payload);
}

export async function processProfileImage(
  imageUriOrBase64: string,
  assetType: ProfileAssetType,
  removeBackground: boolean
): Promise<string> {
  const maxWidth = assetType === 'logo' ? 400 : 480;
  const sourceUri = imageUriOrBase64.startsWith('data:') || imageUriOrBase64.startsWith('file:')
    ? imageUriOrBase64
    : `data:image/jpeg;base64,${imageUriOrBase64}`;

  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: maxWidth } }],
    {
      compress: 0.88,
      format: ImageManipulator.SaveFormat.PNG,
      base64: true,
    }
  );

  if (!manipulated.base64) {
    return sourceUri;
  }

  return cleanAndCropProfilePng(manipulated.base64, assetType, removeBackground);
}
