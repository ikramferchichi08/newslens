//blindspot detection

export function detectBlindspot(distribution: {
  left: number
  center: number
  right: number
}) {
  const total =
    distribution.left + distribution.center + distribution.right

  if (total === 0) return { isBlindspot: false }

  const leftRatio = distribution.left / total
  const rightRatio = distribution.right / total

  if (leftRatio > 0.8) {
    return { isBlindspot: true, direction: "Left Blindspot" }
  }

  if (rightRatio > 0.8) {
    return { isBlindspot: true, direction: "Right Blindspot" }
  }

  return { isBlindspot: false }
}