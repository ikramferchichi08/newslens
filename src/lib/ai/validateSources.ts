//validating data before ai integration
import { Source } from "./loadSources"

export function validateSources(sources: Source[]) {
  const errors: string[] = []

  sources.forEach((source, index) => {
    if (!source.name) errors.push(`Row ${index}: Missing name`)
    if (source.bias_score < -3 || source.bias_score > 3)
      errors.push(`Row ${index}: Invalid bias score`)
    if (source.factuality_score < 1 || source.factuality_score > 5)
      errors.push(`Row ${index}: Invalid factuality score`)
  })

  return errors
}