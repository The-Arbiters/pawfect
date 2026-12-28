/** `Item` is set when the request used ReturnValuesOnConditionCheckFailure and the item exists. */
export function isConditionFailure(err: unknown): err is Error & { Item?: Record<string, unknown> } {
  return err instanceof Error && err.name === 'ConditionalCheckFailedException';
}
