import { View } from "react-native";
import { LocateFixed, MessageSquare, Phone } from "./icons";
import { useApp } from "@/state/app";
import { useLocation } from "@/hooks/use-location";
import { Button, Note, useThemeStyles } from "./ui";
export function EmergencyActions({
  situation,
  compact = false,
}: {
  situation?: string;
  compact?: boolean;
}) {
  const { s } = useThemeStyles();
  const { emergency, openHelp } = useApp();
  const { fix, status } = useLocation();
  return (
    <View style={{ gap: 6 }}>
      <View style={compact ? s.flexRow : { gap: 10 }}>
        <View style={compact ? { flex: 1 } : undefined}>
          <Button
            label={compact ? "Call 911" : "CALL 911"}
            icon={Phone}
            variant="orange"
            small={compact}
            onPress={() => void emergency("call", situation)}
          />
        </View>
        <View style={compact ? { flex: 1 } : undefined}>
          <Button
            label={compact ? "Text 911" : "TEXT 911"}
            icon={MessageSquare}
            variant="outline"
            small={compact}
            onPress={() => void emergency("text", situation)}
          />
        </View>
        {compact && (
          <View style={{ flex: 1 }}>
            <Button
              label="Location"
              small
              icon={LocateFixed}
              onPress={openHelp}
            />
          </View>
        )}
      </View>
      {compact && (
        <Note>
          {fix
            ? "Text 911 will include your GPS location."
            : status === "denied" ||
                status === "disabled" ||
                status === "unavailable"
              ? "Your location isn’t available. Text 911 will ask you to name your trail."
              : "Text 911 will add your GPS location."}
        </Note>
      )}
    </View>
  );
}
