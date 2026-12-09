import type { ReactNode } from "react";
import type { Region } from "@/domain/types";
import { REGION_MARK } from "./status";

export type RegionMarkProps = {
  region: Region;
  /** 默认「国内」「海外」；需要时可以写「国内 3 个平台」之类 */
  children?: ReactNode;
  className?: string;
};

/** 区域：国内 = 实心点，海外 = 空心圈（形状不同，不只靠颜色）。 */
export function RegionMark({ region, children, className }: RegionMarkProps) {
  return (
    <span className={`rg ${region}${className ? ` ${className}` : ""}`} data-shape={REGION_MARK[region].shape}>
      {children ?? REGION_MARK[region].label}
    </span>
  );
}
