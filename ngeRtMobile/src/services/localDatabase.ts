import * as FileSystem from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { RtProfile, SaveProfilePayload } from '../types/profileTypes';

let dbInstance: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  const db = await SQLite.openDatabaseAsync('ngertLocal.db');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS rtProfiles (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      rtNumber TEXT NOT NULL,
      rwNumber TEXT NOT NULL,
      villageName TEXT NOT NULL,
      districtName TEXT NOT NULL,
      cityName TEXT NOT NULL,
      secretariatAddress TEXT NOT NULL,
      chairpersonName TEXT NOT NULL,
      rwChairpersonName TEXT NOT NULL,
      letterSeriesCode TEXT NOT NULL,
      logoBase64 TEXT NOT NULL,
      signatureBase64 TEXT NOT NULL,
      stampBase64 TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS letters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      templateCode TEXT NOT NULL,
      templateName TEXT NOT NULL,
      letterNumber TEXT NOT NULL UNIQUE,
      recipientName TEXT NOT NULL,
      pdfFilename TEXT NOT NULL,
      pdfPath TEXT NOT NULL,
      createdAtMs INTEGER NOT NULL
    );
  `);
  dbInstance = db;
  return db;
}

export async function getLocalProfile(): Promise<RtProfile | null> {
  if (Platform.OS === 'web') {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('ngertProfile') : null;
    return raw ? (JSON.parse(raw) as RtProfile) : null;
  }
  const db = await getDb();
  const row = await db.getFirstAsync<RtProfile>(
    'SELECT * FROM rtProfiles WHERE id = 1'
  );
  return row ?? null;
}

export async function saveLocalProfile(payload: SaveProfilePayload): Promise<RtProfile> {
  const rtNum = payload.rtNumber.trim();
  const rwNum = payload.rwNumber.trim();
  const defaultSeries = `RT${rtNum}-RW${rwNum}`;
  const seriesCode = payload.letterSeriesCode?.trim() || defaultSeries;
  const now = new Date().toISOString();

  const profile: RtProfile = {
    id: 1,
    rtNumber: rtNum,
    rwNumber: rwNum,
    villageName: payload.villageName.trim(),
    districtName: payload.districtName.trim(),
    cityName: payload.cityName.trim(),
    secretariatAddress: (payload.secretariatAddress || '').trim(),
    chairpersonName: payload.chairpersonName.trim(),
    rwChairpersonName: (payload.rwChairpersonName || '').trim(),
    letterSeriesCode: seriesCode,
    logoBase64: payload.logoBase64 || '',
    signatureBase64: payload.signatureBase64 || '',
    stampBase64: payload.stampBase64 || '',
    updatedAt: now,
  };

  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ngertProfile', JSON.stringify(profile));
    }
    return profile;
  }

  const db = await getDb();
  await db.runAsync(
    `INSERT INTO rtProfiles (
      id, rtNumber, rwNumber, villageName, districtName, cityName,
      secretariatAddress, chairpersonName, rwChairpersonName, letterSeriesCode,
      logoBase64, signatureBase64, stampBase64, updatedAt
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      rtNumber = excluded.rtNumber,
      rwNumber = excluded.rwNumber,
      villageName = excluded.villageName,
      districtName = excluded.districtName,
      cityName = excluded.cityName,
      secretariatAddress = excluded.secretariatAddress,
      chairpersonName = excluded.chairpersonName,
      rwChairpersonName = excluded.rwChairpersonName,
      letterSeriesCode = excluded.letterSeriesCode,
      logoBase64 = excluded.logoBase64,
      signatureBase64 = excluded.signatureBase64,
      stampBase64 = excluded.stampBase64,
      updatedAt = excluded.updatedAt`,
    [
      profile.rtNumber,
      profile.rwNumber,
      profile.villageName,
      profile.districtName,
      profile.cityName,
      profile.secretariatAddress,
      profile.chairpersonName,
      profile.rwChairpersonName,
      profile.letterSeriesCode,
      profile.logoBase64,
      profile.signatureBase64,
      profile.stampBase64,
      profile.updatedAt,
    ]
  );

  const verified = await db.getFirstAsync<RtProfile>(
    'SELECT * FROM rtProfiles WHERE id = 1'
  );
  if (!verified) {
    throw new Error('Gagal memverifikasi penyimpanan profil ke database lokal');
  }
  return verified;
}

const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export async function nextLocalLetterNumber(seriesCode: string): Promise<{ seq: number; letterNumber: string }> {
  const now = new Date();
  const monthRoman = romanMonths[now.getMonth()] || 'I';
  const year = now.getFullYear();

  if (Platform.OS === 'web') {
    const seq = Math.floor(Date.now() % 900) + 1;
    const num = `${String(seq).padStart(3, '0')}/${seriesCode}/${monthRoman}/${year}`;
    return { seq, letterNumber: num };
  }

  const db = await getDb();
  let seq = 1;
  while (true) {
    const candidate = `${String(seq).padStart(3, '0')}/${seriesCode}/${monthRoman}/${year}`;
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM letters WHERE letterNumber = ?',
      [candidate]
    );
    if (!existing) {
      return { seq, letterNumber: candidate };
    }
    seq += 1;
  }
}

export async function recordLocalLetter(params: {
  templateCode: string;
  templateName: string;
  letterNumber: string;
  recipientName: string;
  pdfFilename: string;
  pdfPath: string;
}): Promise<number> {
  const nowMs = Date.now();
  if (Platform.OS === 'web') {
    return nowMs;
  }
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO letters (templateCode, templateName, letterNumber, recipientName, pdfFilename, pdfPath, createdAtMs)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      params.templateCode,
      params.templateName,
      params.letterNumber,
      params.recipientName,
      params.pdfFilename,
      params.pdfPath,
      nowMs,
    ]
  );
  return result.lastInsertRowId;
}

export async function cleanupExpiredLocalLetters(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  const db = await getDb();
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const expired = await db.getAllAsync<{ id: number; pdfPath: string }>(
    'SELECT id, pdfPath FROM letters WHERE createdAtMs < ?',
    [cutoffMs]
  );

  for (const row of expired) {
    try {
      const info = await FileSystem.getInfoAsync(row.pdfPath);
      if (info.exists) {
        await FileSystem.deleteAsync(row.pdfPath, { idempotent: true });
      }
    } catch {
      // Ignore file deletion errors for already-removed files
    }
    await db.runAsync('DELETE FROM letters WHERE id = ?', [row.id]);
  }
}
