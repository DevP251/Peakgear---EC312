import { useState } from "react"
import { StyleSheet, View } from "react-native"

import { palette } from "@/constants/palette"
import { useCatalog } from "@/lib/catalog-context"
import { EMPTY_FINDER_ANSWERS } from "@/lib/finder"
import type { FinderAnswers } from "@/lib/types"
import { FinderQuiz } from "@/screens/finder/quiz"
import { FinderResults } from "@/screens/finder/results"

export function FinderScreen() {
  const catalog = useCatalog()
  const [answers, setAnswers] = useState<FinderAnswers>(EMPTY_FINDER_ANSWERS)
  const [phase, setPhase] = useState<"quiz" | "results">("quiz")

  return (
    <View style={styles.screen}>
      {phase === "quiz" ? (
        <FinderQuiz answers={answers} onChange={setAnswers} onFinish={() => setPhase("results")} />
      ) : (
        <FinderResults products={catalog.products} answers={answers} onEdit={() => setPhase("quiz")} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
})
