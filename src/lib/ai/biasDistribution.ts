//Blindspot detection depends on bias distribution.
//Now our AI can: Cluster articles,Analyze bias distribution per story,Detect blindspots

export function calculateBiasDistribution(biasScores: number[]) {
  const distribution = {
    left: 0,
    center: 0,
    right: 0,
  }

  biasScores.forEach((score) => {
    if (score < -0.5) distribution.left++
    else if (score > 0.5) distribution.right++
    else distribution.center++
  })

  return distribution
}