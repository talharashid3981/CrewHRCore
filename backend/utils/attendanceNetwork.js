import { isIPv4 } from "node:net";

const parseIPv4 = (value) => {
  if (typeof value !== "string") return null;
  const address = value.startsWith("::ffff:")
    ? value.slice("::ffff:".length)
    : value;
  if (!isIPv4(address)) return null;
  return address.split(".").reduce((result, octet) => ((result << 8) | Number(octet)) >>> 0, 0);
};

export const isValidIPv4Range = (value) => {
  if (typeof value !== "string") return false;
  const [address, prefix, ...extra] = value.trim().split("/");
  if (extra.length || parseIPv4(address) === null) return false;
  if (prefix === undefined) return true;
  return /^(1[6-9]|2\d|3[0-2])$/.test(prefix);
};

export const isOfficeNetworkAddress = (requestAddress, allowedRanges = []) => {
  const address = parseIPv4(requestAddress);
  if (address === null) return false;
  return allowedRanges.some((range) => {
    if (!isValidIPv4Range(range)) return false;
    const [networkText, prefixText] = range.trim().split("/");
    const network = parseIPv4(networkText);
    const prefix = prefixText === undefined ? 32 : Number(prefixText);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return (address & mask) === (network & mask);
  });
};
