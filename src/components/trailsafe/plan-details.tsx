import { useState } from "react";
import { Platform, View } from "react-native";
import { US_TIME_ZONES } from "@/content/regions";
import {
  contactName,
  suggestOverdue,
  withStart,
  type Profile,
  type TripPlan,
} from "@/lib/plans";
import { DateTimeField } from "./date-time-field";
import { Checkbox, Chip, Field, Kicker, Note, useThemeStyles } from "./ui";

/** Everything beyond the three questions. All optional, and already filled in where TrailSafe can. */
export function PlanDetails({
  plan,
  profile,
  showStart,
  onChange,
}: {
  plan: TripPlan;
  profile: Profile;
  /** False when the form above already asks when they leave. */
  showStart: boolean;
  onChange: (update: (plan: TripPlan) => TripPlan) => void;
}) {
  const { s } = useThemeStyles();
  const [zones, setZones] = useState(false);
  const set = (patch: Partial<TripPlan>) =>
    onChange((p) => ({ ...p, ...patch }));
  const field = (
    key: keyof TripPlan,
    label: string,
    placeholder?: string,
    multiline = false,
  ) => (
    <Field
      key={key}
      label={label}
      placeholder={placeholder}
      value={String(plan[key] ?? "")}
      multiline={multiline}
      onChangeText={(text) => set({ [key]: text })}
      keyboardType={
        key === "partySize"
          ? "number-pad"
          : key === "travelerPhone"
            ? "phone-pad"
            : "default"
      }
    />
  );
  const cars = [
    { vehicle: profile.vehicle.trim(), plate: profile.plate.trim() },
    { vehicle: profile.vehicle2.trim(), plate: profile.plate2.trim() },
  ].filter((car) => car.vehicle || car.plate);
  const side = Platform.OS === "web" ? s.flexRow : undefined;
  return (
    <View>
      {showStart && (
        <>
          <Kicker>Leaving</Kicker>
          <View style={side}>
            <View style={{ flex: 1 }}>
              <DateTimeField
                label="Leaving day"
                value={plan.date}
                mode="date"
                timeZone={plan.timeZone}
                onChange={(date) => onChange((p) => withStart(p, { date }))}
              />
            </View>
            <View style={{ flex: 1 }}>
              <DateTimeField
                label="Leaving time"
                value={plan.startTime}
                mode="time"
                timeZone={plan.timeZone}
                referenceDate={plan.date}
                onChange={(startTime) => set({ startTime })}
              />
            </View>
          </View>
        </>
      )}
      {field("partySize", "How many people", "1")}

      <Kicker>You and your car</Kicker>
      {field("travelerName", "Your name")}
      {field("travelerPhone", "Your phone")}
      {cars.length > 1 && (
        <View style={[s.wrap, { marginBottom: 12 }]}>
          {cars.map((car, i) => (
            <Chip
              key={i}
              label={car.vehicle || car.plate}
              selected={
                plan.vehicle.trim() === car.vehicle &&
                plan.plate.trim() === car.plate
              }
              onPress={() => set(car)}
            />
          ))}
        </View>
      )}
      {field("vehicle", "Car color, make and model", "Blue Subaru Outback")}
      {field("plate", "License plate and state", "WA ABC1234")}

      <Kicker>Route</Kicker>
      {field("trailhead", "Trailhead or parking area")}
      {field(
        "route",
        "Planned route",
        "Up the main trail to the lookout, back the same way",
        true,
      )}
      {field("backup", "If plans change", "Turn around by 1 PM either way")}

      <Kicker>Check-in time</Kicker>
      <Note>
        {`When should ${contactName(plan)} start to worry? Allow time for a slow hike out and no signal.`}
      </Note>
      <View style={[s.wrap, { marginVertical: 12 }]}>
        {[2, 3, 4, 12].map((hours) => {
          const time = suggestOverdue(
            plan.returnDate,
            plan.returnTime,
            hours,
            plan.timeZone.trim(),
          );
          return (
            <Chip
              tight
              key={hours}
              label={`${hours} hours after`}
              selected={
                !!time &&
                time.overdueDate === plan.overdueDate &&
                time.overdueTime === plan.overdueTime
              }
              onPress={() => time && set(time)}
            />
          );
        })}
      </View>
      <View style={side}>
        <View style={{ flex: 1 }}>
          <DateTimeField
            label="Check-in date"
            value={plan.overdueDate}
            mode="date"
            timeZone={plan.timeZone}
            onChange={(overdueDate) => set({ overdueDate })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <DateTimeField
            label="Check-in time"
            value={plan.overdueTime}
            mode="time"
            timeZone={plan.timeZone}
            referenceDate={plan.overdueDate}
            onChange={(overdueTime) => set({ overdueTime })}
          />
        </View>
      </View>
      <Checkbox
        label="Remind me to check in"
        description="Your phone reminds you when you’re due back and at your check-in time. It never contacts anyone else."
        checked={plan.remind}
        onPress={() => set({ remind: !plan.remind })}
      />

      <Kicker>For rescuers</Kicker>
      <Note>The more they know, the faster they can find you.</Note>
      <View style={[s.wrap, { marginVertical: 12 }]}>
        {["Phone", "Satellite messenger", "PLB", "Radio", "Other"].map((c) => (
          <Chip
            tight
            key={c}
            label={c}
            selected={plan.comms.includes(c)}
            onPress={() =>
              set({
                comms: plan.comms.includes(c)
                  ? plan.comms.filter((x) => x !== c)
                  : [...plan.comms, c],
              })
            }
          />
        ))}
      </View>
      {field("members", "Names and ages of your group", undefined, true)}
      {field("outerwear", "Jacket and pack colors")}
      {field("shelter", "Tent or shelter color")}
      {field("boots", "Boots or shoes")}
      {field("medical", "Medical conditions", undefined, true)}
      {field("allergies", "Allergies and medications", undefined, true)}
      {field("experience", "Hiking experience")}
      {field("extraVehicles", "Other cars")}
      {field("notes", "Anything else", undefined, true)}

      <Chip
        label={`Time zone: ${plan.timeZone}`}
        selected={false}
        onPress={() => setZones(!zones)}
      />
      {zones && (
        <View style={{ marginTop: 12 }}>
          <View style={[s.wrap, { marginBottom: 12 }]}>
            {US_TIME_ZONES.map((tz) => (
              <Chip
                tight
                key={tz.id}
                label={tz.label}
                selected={plan.timeZone.trim() === tz.id}
                onPress={() => set({ timeZone: tz.id })}
              />
            ))}
          </View>
          <Field
            label="Trip time zone"
            value={plan.timeZone}
            autoCapitalize="none"
            onChangeText={(timeZone) => set({ timeZone })}
          />
        </View>
      )}
    </View>
  );
}
