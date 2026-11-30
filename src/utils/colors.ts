/** Shared visual tokens for the TCC Clinic interface and data visualizations. */
export const MAROON = {
    primary: "#800020",
    dark: "#590015",
    deep: "#690018",
    medium: "#A32645",
    light: "#C45B76",
    soft: "#D990A3",
    pale: "#F3DDE3",
    veryLight: "#FAF0F2",
    border: "#E8CBD3",
    text: "#252025",
    secondaryText: "#777078",
    mutedText: "#999099",
} as const;

/** Ordered for charts: high contrast while remaining within the brand family. */
export const MAROON_CHART_COLORS = [
    MAROON.primary,
    MAROON.medium,
    MAROON.light,
    MAROON.deep,
    MAROON.soft,
    "#8F1F3A",
    "#B84966",
    "#6E1027",
    "#D06F88",
    "#7B2940",
] as const;
