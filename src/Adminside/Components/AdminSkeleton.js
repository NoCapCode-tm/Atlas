import React from "react";
import styles from "../CSS/AdminSkeleton.module.css";

export const SkeletonBlock = ({
  width = "100%",
  height = "16px",
  radius = "8px",
  className = "",
  style = {},
}) => (
  <div
    className={`${styles.shimmer} ${className}`}
    style={{ width, height, borderRadius: radius, ...style }}
    aria-hidden="true"
  />
);

export const KpiRowSkeleton = ({ count = 4 }) => (
  <div className={styles.kpiGrid} style={{ "--kpi-count": count }}>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className={styles.kpiCard}>
        <div className={styles.rowBetween}>
          <SkeletonBlock width="55%" height="14px" />
          <SkeletonBlock width="28px" height="28px" radius="8px" />
        </div>
        <SkeletonBlock width="42%" height="30px" style={{ marginTop: 14 }} />
        <SkeletonBlock width="68%" height="12px" style={{ marginTop: 10 }} />
      </div>
    ))}
  </div>
);

export const ChartCardSkeleton = ({ height = 260, subtitle = true }) => (
  <div className={styles.card}>
    <div className={styles.rowBetween}>
      <div>
        <SkeletonBlock width="180px" height="18px" />
        {subtitle && (
          <SkeletonBlock width="240px" height="12px" style={{ marginTop: 8 }} />
        )}
      </div>
      <SkeletonBlock width="90px" height="28px" radius="8px" />
    </div>
    <SkeletonBlock
      width="100%"
      height={`${height}px`}
      radius="12px"
      style={{ marginTop: 18 }}
    />
  </div>
);

export const TableSkeleton = ({ rows = 6, cols = 5 }) => (
  <div className={styles.card}>
    <div className={styles.tableHeader}>
      {Array.from({ length: cols }).map((_, idx) => (
        <SkeletonBlock key={idx} width="75%" height="12px" />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <div key={rIdx} className={styles.tableRow}>
        {Array.from({ length: cols }).map((__, cIdx) => (
          <SkeletonBlock
            key={cIdx}
            width={cIdx === 0 ? "85%" : "68%"}
            height="14px"
          />
        ))}
      </div>
    ))}
  </div>
);

export const CardGridSkeleton = ({ count = 6, height = 180 }) => (
  <div className={styles.cardGrid}>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className={styles.card} style={{ minHeight: height }}>
        <div className={styles.rowBetween}>
          <div className={styles.rowGap}>
            <SkeletonBlock width="40px" height="40px" radius="50%" />
            <div>
              <SkeletonBlock width="130px" height="15px" />
              <SkeletonBlock width="90px" height="12px" style={{ marginTop: 6 }} />
            </div>
          </div>
          <SkeletonBlock width="68px" height="24px" radius="999px" />
        </div>
        <SkeletonBlock width="100%" height="12px" style={{ marginTop: 18 }} />
        <SkeletonBlock width="78%" height="12px" style={{ marginTop: 8 }} />
        <div className={styles.rowBetween} style={{ marginTop: 20 }}>
          <SkeletonBlock width="35%" height="26px" radius="8px" />
          <SkeletonBlock width="35%" height="26px" radius="8px" />
        </div>
      </div>
    ))}
  </div>
);

export const KanbanSkeleton = ({ cols = 4, cardsPerCol = 3 }) => (
  <div className={styles.kanbanGrid} style={{ "--kanban-cols": cols }}>
    {Array.from({ length: cols }).map((_, colIdx) => (
      <div key={colIdx} className={styles.kanbanCol}>
        <div className={styles.rowBetween} style={{ marginBottom: 14 }}>
          <SkeletonBlock width="110px" height="16px" />
          <SkeletonBlock width="28px" height="22px" radius="999px" />
        </div>
        {Array.from({ length: cardsPerCol }).map((__, cIdx) => (
          <div key={cIdx} className={styles.kanbanCard}>
            <div className={styles.rowBetween}>
              <SkeletonBlock width="60px" height="20px" radius="6px" />
              <SkeletonBlock width="22px" height="22px" radius="6px" />
            </div>
            <SkeletonBlock width="88%" height="15px" style={{ marginTop: 12 }} />
            <SkeletonBlock width="64%" height="12px" style={{ marginTop: 8 }} />
            <div className={styles.rowBetween} style={{ marginTop: 14 }}>
              <SkeletonBlock width="90px" height="12px" />
              <SkeletonBlock width="26px" height="26px" radius="50%" />
            </div>
          </div>
        ))}
      </div>
    ))}
  </div>
);

export const DetailPageSkeleton = () => (
  <div className={styles.detailWrap}>
    <div className={styles.card}>
      <div className={styles.rowBetween}>
        <div className={styles.rowGap}>
          <SkeletonBlock width="64px" height="64px" radius="16px" />
          <div>
            <SkeletonBlock width="220px" height="24px" />
            <SkeletonBlock width="150px" height="14px" style={{ marginTop: 8 }} />
          </div>
        </div>
        <div className={styles.rowGap}>
          <SkeletonBlock width="110px" height="38px" radius="10px" />
          <SkeletonBlock width="110px" height="38px" radius="10px" />
        </div>
      </div>
    </div>
    <KpiRowSkeleton count={4} />
    <div className={styles.twoCol}>
      <ChartCardSkeleton height={240} />
      <TableSkeleton rows={5} cols={4} />
    </div>
  </div>
);
