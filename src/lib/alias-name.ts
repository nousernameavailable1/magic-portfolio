export function maxLocalPartLength(domain: string) {
  return Math.min(64, 89 - domain.length);
}
export function validAlias(value: string, domain: string) {
  const name = value.trim().toLowerCase();
  return (
    name.length <= maxLocalPartLength(domain) && /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?$/.test(name)
  );
}
