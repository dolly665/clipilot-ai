import type { PlatformKey } from "@/domain/platforms";
import { derivativePath } from "@/server/storage";

/** 图卡在 DATA_DIR 下的目录：审核页画好后自动存到这里（见 /api/derivatives/[id]/cards） */
export function cardDir(sourceId: string, platform: PlatformKey) {
  return derivativePath(sourceId, `cards/${platform}`);
}
