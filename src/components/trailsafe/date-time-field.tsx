import { View } from "react-native";
import { T, fonts, useThemeStyles } from "./ui";
export type DateTimeFieldProps = {
  label: string;
  value: string;
  mode: "date" | "time";
  timeZone: string;
  referenceDate?: string;
  onChange: (value: string) => void;
};
/** The browser's own date or time picker, which shows and accepts the person's usual format. */
export function DateTimeField({
  label,
  value,
  mode,
  onChange,
}: DateTimeFieldProps) {
  const { C } = useThemeStyles();
  return (
    <View style={{ gap: 6, marginBottom: 15 }}>
      <T style={{ fontFamily: fonts.bold, fontSize: 13, color: C.fieldLabel }}>
        {label}
      </T>
      <input
        type={mode}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{
          fontFamily: fonts.body,
          fontSize: 16,
          color: C.ink,
          backgroundColor: C.cardBg,
          border: `1.5px solid ${C.line}`,
          borderRadius: 6,
          padding: "0 12px",
          height: 48,
          width: "100%",
          boxSizing: "border-box",
        }}
      />
    </View>
  );
}
