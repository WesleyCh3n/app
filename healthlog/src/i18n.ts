export const LOCALE = 'zh-TW'

export const BODY_PARTS = [
  '手指',
  '手掌',
  '手腕',
  '頭部',
  '頸部',
  '肩膀',
  '手臂',
  '手肘',
  '胸部',
  '腹部',
  '上背',
  '下背',
  '髖部',
  '腿部',
  '膝蓋',
  '腳踝',
  '腳掌',
  '其他',
]

export const OTHER_BODY_PART = '其他'
export const FINGER_BODY_PART = '手指'

export const FINGERS = ['拇指', '食指', '中指', '無名指', '小指']
export const KNUCKLES = ['指根關節', '中間關節', '指尖關節']

// Entries saved before the zh-TW UI stored English body-part names.
const LEGACY_BODY_PARTS: Record<string, string> = {
  Head: '頭部',
  Neck: '頸部',
  Shoulder: '肩膀',
  Arm: '手臂',
  Elbow: '手肘',
  Wrist: '手腕',
  Hand: '手掌',
  Chest: '胸部',
  Abdomen: '腹部',
  'Upper back': '上背',
  'Lower back': '下背',
  Hip: '髖部',
  Leg: '腿部',
  Knee: '膝蓋',
  Ankle: '腳踝',
  Foot: '腳掌',
  Other: '其他',
}

export function bodyPartLabel(part: string): string {
  return LEGACY_BODY_PARTS[part] ?? part
}
