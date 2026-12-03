import { isIP } from "node:net";

const isValidAddress = (value) =>
  typeof value === "string" && isIP(value.trim()) !== 0;

const parseForwardedAddresses = (value) => {
  if (typeof value !== "string") return [];
  return value
    .slice(0, 512)
    .split(",")
    .map((address) => address.trim())
    .filter(isValidAddress)
    .slice(0, 8);
};

export const getRequestIpDiagnostics = (req) => {
  const forwardedFor = req.headers?.["x-forwarded-for"];
  const realIp = req.headers?.["x-real-ip"];
  const proxyTrust = req.app?.get?.("trust proxy");
  const trustProxySetting = Array.isArray(proxyTrust)
    ? `CIDR allowlist (${proxyTrust.length} entries)`
    : typeof proxyTrust === "function"
      ? "custom function"
      : proxyTrust === false || proxyTrust === undefined
        ? "disabled"
        : String(proxyTrust);

  return {
    serverObservedIp: isValidAddress(req.ip) ? req.ip.trim() : null,
    socketPeerIp: isValidAddress(req.socket?.remoteAddress)
      ? req.socket.remoteAddress.trim()
      : null,
    expressTrustedIps: Array.isArray(req.ips)
      ? req.ips.filter(isValidAddress).map((address) => address.trim()).slice(0, 8)
      : [],
    forwardedForChain: parseForwardedAddresses(forwardedFor),
    realIpHeader: isValidAddress(realIp) ? realIp.trim() : null,
    trustProxySetting,
  };
};
