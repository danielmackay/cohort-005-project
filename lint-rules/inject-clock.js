// A function that reads the current time itself cannot be tested at a fixed
// moment. Module code takes the time as an argument ("Inject the clock" in
// CODING_STANDARDS.md), and the route passes `new Date()` in.

const isDateIdentifier = (node) =>
  node.type === "Identifier" && node.name === "Date";

const isDateNow = (callee) =>
  callee.type === "MemberExpression" &&
  !callee.computed &&
  isDateIdentifier(callee.object) &&
  callee.property.name === "now";

const noAmbientTime = {
  meta: {
    type: "problem",
    messages: {
      ambient:
        "Take the current time as an argument instead of reading it here. See 'Inject the clock' in CODING_STANDARDS.md.",
    },
  },
  create(context) {
    return {
      NewExpression(node) {
        if (isDateIdentifier(node.callee) && node.arguments.length === 0) {
          context.report({ node, messageId: "ambient" });
        }
      },
      CallExpression(node) {
        if (isDateNow(node.callee)) {
          context.report({ node, messageId: "ambient" });
        }
      },
    };
  },
};

export default {
  meta: { name: "clock" },
  rules: { "no-ambient-time": noAmbientTime },
};
