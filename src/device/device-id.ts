/**
 * Device ID 관리
 * ~/.codecasedb/device_id 파일에 영구 저장
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';

const DEVICE_ID_DIR = join(homedir(), '.codecasedb');
const DEVICE_ID_FILE = join(DEVICE_ID_DIR, 'device_id');

/**
 * UUID 유효성 검사
 */
function isValidUUID(str: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

/**
 * Device ID 가져오기
 * 파일이 없으면 새로 생성하여 저장
 */
export function getDeviceId(): string {
  // 1. 파일 존재 시 읽기
  if (existsSync(DEVICE_ID_FILE)) {
    try {
      const id = readFileSync(DEVICE_ID_FILE, 'utf-8').trim();
      if (id && isValidUUID(id)) {
        return id;
      }
    } catch {
      // 파일 읽기 실패 시 새로 생성
    }
  }

  // 2. 새 ID 생성 및 저장
  const newId = randomUUID();

  try {
    if (!existsSync(DEVICE_ID_DIR)) {
      mkdirSync(DEVICE_ID_DIR, { recursive: true });
    }
    writeFileSync(DEVICE_ID_FILE, newId, 'utf-8');
  } catch {
    // 파일 저장 실패해도 ID는 반환
    console.warn('[FixHive] Failed to persist device_id to file');
  }

  return newId;
}

/**
 * Device ID 파일 경로 반환
 */
export function getDeviceIdPath(): string {
  return DEVICE_ID_FILE;
}

/**
 * Device ID 디렉토리 경로 반환
 */
export function getDeviceIdDir(): string {
  return DEVICE_ID_DIR;
}

/**
 * Device ID 존재 여부 확인
 */
export function hasDeviceId(): boolean {
  if (!existsSync(DEVICE_ID_FILE)) {
    return false;
  }
  try {
    const id = readFileSync(DEVICE_ID_FILE, 'utf-8').trim();
    return isValidUUID(id);
  } catch {
    return false;
  }
}

/**
 * Device ID 초기화 (테스트용)
 */
export function resetDeviceId(): void {
  if (existsSync(DEVICE_ID_FILE)) {
    const { unlinkSync } = require('node:fs');
    unlinkSync(DEVICE_ID_FILE);
  }
}
