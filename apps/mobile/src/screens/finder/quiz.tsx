import { useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import {
  toggleGearGroup,
  visibleFinderSteps,
  type FinderStep,
} from "@/lib/finder"
import type { FinderAnswers } from "@/lib/types"

export function FinderQuiz({
  answers,
  onChange,
  onFinish,
}: {
  answers: FinderAnswers
  onChange: (next: FinderAnswers) => void
  onFinish: () => void
}) {
  const [step, setStep] = useState(0)
  const steps = visibleFinderSteps(answers)
  const index = Math.min(step, Math.max(steps.length - 1, 0))
  const current = steps[index]
  const bottom = useTabClearance()
  const canContinue = current?.id !== "gear_groups" || answers.gear_groups.length > 0
  const last = index === steps.length - 1

  if (!current) return null

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.fill} contentContainerStyle={[styles.content, { paddingBottom: bottom }]}>
        <Text style={styles.kicker}>
          Bước {index + 1} / {steps.length}
        </Text>
        <View style={styles.track}>
          <View style={[styles.progress, { width: `${Math.round(((index + 1) / steps.length) * 100)}%` }]} />
        </View>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.hint}>{current.hint}</Text>
        <StepOptions step={current} answers={answers} onChange={onChange} />
        <View style={styles.footer}>
          {index > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setStep(index - 1)} style={styles.back}>
              <Text style={styles.backText}>Quay lại</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={!canContinue}
            onPress={() => {
              if (!canContinue) return
              if (last) onFinish()
              else setStep(index + 1)
            }}
            style={[styles.next, !canContinue ? styles.nextOff : null]}
          >
            <Text style={[styles.nextText, !canContinue ? styles.nextTextOff : null]}>
              {last ? "Xem kết quả" : "Tiếp tục"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  )
}

function StepOptions({
  step,
  answers,
  onChange,
}: {
  step: FinderStep
  answers: FinderAnswers
  onChange: (next: FinderAnswers) => void
}) {
  if (step.mode === "capacity") {
    return (
      <View style={styles.options}>
        {step.sections.map((section) => (
          <View key={section.key} style={styles.options}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.options.map((option) => {
              const selected = answers[section.key] === option.value
              return (
                <OptionButton
                  key={option.value}
                  label={option.label}
                  selected={selected}
                  onPress={() => onChange({ ...answers, [section.key]: option.value })}
                />
              )
            })}
          </View>
        ))}
      </View>
    )
  }

  return (
    <View style={[styles.options, step.mode === "multi" && styles.chips]}>
      {step.options.map((option) => {
        const selected =
          step.mode === "multi"
            ? answers.gear_groups.includes(option.value)
            : answers[step.id] === option.value
        return (
          <OptionButton
            key={option.value}
            label={option.label}
            selected={selected}
            onPress={() => {
              if (step.mode === "multi") {
                onChange({
                  ...answers,
                  gear_groups: toggleGearGroup(answers.gear_groups, option.value, option.exclusive),
                })
                return
              }
              onChange({ ...answers, [step.id]: option.value })
            }}
          />
        )
      })}
    </View>
  )
}

function OptionButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.option, selected ? styles.optionOn : null]}
    >
      <Text style={[styles.optionText, selected ? styles.optionTextOn : null]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  kicker: {
    color: palette.accent,
    fontSize: 13,
    fontWeight: "800",
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: palette.line,
    overflow: "hidden",
  },
  progress: {
    height: 6,
    backgroundColor: palette.accent,
  },
  title: {
    color: palette.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
  },
  hint: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  options: {
    gap: 8,
  },
  chips: { flexDirection: "row", flexWrap: "wrap" },
  sectionTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 4,
  },
  option: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  optionOn: {
    borderColor: palette.accent,
    backgroundColor: palette.soft,
  },
  optionText: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "600",
  },
  optionTextOn: {
    color: palette.accentPressed,
    fontWeight: "800",
  },
  footer: {
    gap: 8,
    paddingTop: 4,
  },
  back: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    color: palette.muted,
    fontSize: 14,
    fontWeight: "700",
  },
  next: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  nextOff: {
    backgroundColor: palette.line,
  },
  nextText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
  nextTextOff: {
    color: palette.muted,
  },
})
