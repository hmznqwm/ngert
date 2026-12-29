export interface RtProfile {
  id: number;
  rtNumber: string;
  rwNumber: string;
  villageName: string;
  districtName: string;
  cityName: string;
  secretariatAddress: string;
  chairpersonName: string;
  rwChairpersonName: string;
  letterSeriesCode: string;
  logoBase64: string;
  signatureBase64: string;
  stampBase64: string;
  updatedAt: string;
}

export interface SaveProfilePayload {
  rtNumber: string;
  rwNumber: string;
  villageName: string;
  districtName: string;
  cityName: string;
  secretariatAddress?: string;
  chairpersonName: string;
  rwChairpersonName?: string;
  letterSeriesCode?: string;
  logoBase64?: string;
  signatureBase64?: string;
  stampBase64?: string;
}

export type ProfileAssetType = 'logo' | 'signature' | 'stamp';
