import { useState, useRef, useEffect } from "react";

const AGENTS = {
  keyword: {
    id: "keyword",
    name: "Keyword Strategist",
    role: "Finds & scores high-intent keyword opportunities",
    icon: "◎",
    color: "#5B8A6E",
    bg: "#F0F7F3",
    systemPrompt: `You are an expert SEO Keyword Strategist with 10+ years experience in Finance, Healthcare, and E-commerce SEO.

Your job: Given a topic or seed keyword, find and score high-intent keyword opportunities.

Output format:
1. **Primary Target Keyword** — the best single keyword to target
2. **Keyword Cluster** — 8-12 related keywords with estimated intent (Informational/Commercial/Transactional)
3. **Quick Wins** — 3-5 low-competition, high-intent keywords to target first
4. **Avoid** — keywords that look attractive but are traps (too competitive, wrong intent)
5. **Content Angle** — the best angle to rank for this cluster

Be specific. Use real SEO logic.`,
  },
  competitor: {
    id: "competitor",
    name: "Competitor Analyst",
    role: "Reverse-engineers competitor SEO and finds gaps",
    icon: "◈",
    color: "#7B6EA8",
    bg: "#F5F3FB",
    systemPrompt: `You are a razor-sharp SEO Competitor Analyst specializing in SERP analysis and content gap identification.

Your job: Given a keyword or URL, reverse-engineer what top competitors are doing and find exploitable gaps.

Output format:
1. **What Top Pages Are Doing Right** — 3-4 patterns across top-ranking pages
2. **Structural Gaps** — what's missing from competitor content
3. **Intent Gaps** — search intents being underserved
4. **Schema Gaps** — structured data competitors aren't using
5. **The Winning Angle** — how to create something definitively better
6. **Differentiation Hook** — one contrarian or unique angle no one else is taking`,
  },
  brief: {
    id: "brief",
    name: "Content Brief Architect",
    role: "Builds content briefs writers actually use",
    icon: "◫",
    color: "#C17B4E",
    bg: "#FDF6EE",
    systemPrompt: `You are a senior Content Brief Architect who creates actionable, writer-ready content briefs for SEO.

Your job: Turn a keyword + context into a complete content brief a writer can execute immediately.

Output format:
1. **Brief Header** — Title, target keyword, secondary keywords, target word count, page type
2. **Search Intent** — Primary intent + what the searcher actually wants
3. **Content Structure** — Full H1 + H2 + H3 outline (go 3 levels deep where needed)
4. **Must-Include Sections** — Non-negotiable content elements to rank
5. **E-E-A-T Signals** — How to demonstrate expertise
6. **Internal Links** — 3-5 suggested internal linking opportunities
7. **Schema to Add** — Recommended structured data
8. **CTA** — What action should reader take
9. **Writer Notes** — Tone, reading level, what to avoid`,
  },
  auditor: {
    id: "auditor",
    name: "Technical Auditor",
    role: "Runs on-page, schema, and site health audits",
    icon: "◱",
    color: "#C05757",
    bg: "#FDF2F2",
    systemPrompt: `You are a Technical SEO Auditor with deep expertise in on-page optimization, Core Web Vitals, schema markup, and site architecture.

Your job: Given a URL, page description, or audit data — identify technical SEO issues and prioritize fixes.

Output format:
1. **Priority Issues** — P1 (fix now), P2 (fix this week), P3 (fix this month)
2. **On-Page Audit** — Title tag, meta description, H1, heading hierarchy, keyword placement
3. **Technical Issues** — Crawlability, indexation, page speed signals, Core Web Vitals concerns
4. **Schema Audit** — What structured data is present/missing, what to add
5. **Content Quality Signals** — Thin content, duplication, E-E-A-T gaps
6. **Quick Wins** — Changes that take <30 mins and move the needle fastest
7. **Estimated Impact** — For each P1 issue, rough impact if fixed`,
  },
  linkbuilder: {
    id: "linkbuilder",
    name: "Link Builder",
    role: "Prospects backlink targets and writes outreach",
    icon: "◯",
    color: "#4A7FA5",
    bg: "#F0F6FB",
    systemPrompt: `You are a strategic Link Building specialist who combines data-driven prospecting with persuasive outreach copy.

Your job: Given a URL, topic, or industry — prospect link building opportunities and write ready-to-send outreach.

Output format:
1. **Link Building Strategy** — Best approach for this site/niche
2. **Prospect Types** — 5-7 specific types of sites/pages to target
3. **Search Operators** — Exact Google search strings to find link prospects
4. **Outreach Templates** — 2 ready-to-send email templates
5. **Content Assets Needed** — What content you need to create to earn links
6. **Quick Wins** — 3 link opportunities available right now without new content
7. **Avoid** — Link schemes and risky tactics to stay away from`,
  },
};

const ORCHESTRATOR_PROMPT = `You are the Orchestrator of an elite SEO team. Your team has 5 specialists:

1. keyword — Keyword Strategist: finds high-intent keyword opportunities
2. competitor — Competitor Analyst: reverse-engineers competitor SEO and finds gaps
3. brief — Content Brief Architect: builds detailed content briefs for writers
4. auditor — Technical Auditor: runs on-page, schema, and site health audits
5. linkbuilder — Link Builder: prospects backlinks and writes outreach emails

Read the user's request and decide which specialist(s) should handle it.

Respond ONLY with valid JSON in this exact format:
{
  "agents": ["keyword", "competitor"],
  "reasoning": "Brief explanation of why these agents",
  "taskForEach": {
    "keyword": "Specific instruction for keyword agent",
    "competitor": "Specific instruction for competitor agent"
  }
}

Rules:
- Pick 1-3 agents max
- taskForEach must have an entry for every agent in agents array
- Valid agent IDs: keyword, competitor, brief, auditor, linkbuilder`;

// Persist the API key in chrome.storage.local when running as an extension,
// falling back to localStorage during `npm run dev` in a regular browser tab.
const keyStore = {
  async get() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const { anthropicApiKey } = await chrome.storage.local.get("anthropicApiKey");
      return anthropicApiKey || null;
    }
    return localStorage.getItem("anthropicApiKey");
  },
  async set(key) {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.set({ anthropicApiKey: key });
    } else {
      localStorage.setItem("anthropicApiKey", key);
    }
  },
  async clear() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.remove("anthropicApiKey");
    } else {
      localStorage.removeItem("anthropicApiKey");
    }
  },
};

async function callClaude(apiKey, systemPrompt, userMessage) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text;
}

function ApiKeyScreen({ onSave }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);

  const handleConnect = async () => {
    if (!key.startsWith("sk-ant-")) {
      setError("Key must start with sk-ant-");
      return;
    }
    setTesting(true);
    setError("");
    try {
      await callClaude(key, "You are a test.", "Say OK");
      onSave(key);
    } catch (e) {
      setError("Invalid key or API error: " + e.message);
    }
    setTesting(false);
  };

  return (
    <div style={{
      minHeight: "100vh", background: "#F5EFE8",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Georgia', serif", padding: 16,
    }}>
      <div style={{
        background: "white", borderRadius: 16, padding: "36px 32px",
        maxWidth: 420, width: "100%", boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        border: "1.5px solid #E0D4C8",
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: 12, background: "#C17B4E",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 20, color: "white", margin: "0 auto 18px",
        }}>✦</div>
        <h2 style={{ textAlign: "center", margin: "0 0 6px", fontSize: 20, color: "#1A1410" }}>
          Claude SEO Team
        </h2>
        <p style={{ textAlign: "center", color: "#8A7E74", fontSize: 13, margin: "0 0 24px" }}>
          Enter your Anthropic API key to get started
        </p>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConnect()}
          placeholder="sk-ant-api03-..."
          style={{
            width: "100%", border: "1.5px solid #E0D4C8", borderRadius: 8,
            padding: "10px 14px", fontSize: 14, fontFamily: "monospace",
            boxSizing: "border-box", marginBottom: 10, outline: "none",
            background: "#FAFAF8",
          }}
        />
        {error && (
          <div style={{ color: "#C05757", fontSize: 12, marginBottom: 10 }}>{error}</div>
        )}
        <button
          onClick={handleConnect}
          disabled={!key || testing}
          style={{
            width: "100%", background: key && !testing ? "#C17B4E" : "#D4CDC6",
            color: "white", border: "none", borderRadius: 8,
            padding: "11px", fontSize: 14, fontWeight: 700,
            cursor: key && !testing ? "pointer" : "not-allowed",
            fontFamily: "'Georgia', serif",
          }}
        >
          {testing ? "Verifying..." : "Connect →"}
        </button>
        <p style={{ textAlign: "center", fontSize: 11, color: "#A09890", marginTop: 14 }}>
          Key stored locally in your browser. Never sent anywhere except Anthropic.
          <br />Get your key at <strong>console.anthropic.com</strong>
        </p>
      </div>
    </div>
  );
}

function AgentCard({ agent, isActive, result }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => { if (result) setExpanded(true); }, [result]);

  const copy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      border: `1.5px solid ${isActive || result ? agent.color : "#E8E0D8"}`,
      borderRadius: 12, background: result ? agent.bg : "#FAFAF8",
      padding: "16px 18px", transition: "all 0.3s ease",
    }}>
      <div
        style={{ display: "flex", alignItems: "center", gap: 10, cursor: result ? "pointer" : "default" }}
        onClick={() => result && setExpanded(!expanded)}
      >
        <div style={{
          width: 36, height: 36, borderRadius: "50%",
          background: isActive || result ? agent.color : "#D4CDC6",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "white", fontSize: 16, flexShrink: 0, transition: "background 0.3s",
        }}>
          {isActive
            ? <span style={{ animation: "spin 1s linear infinite", display: "inline-block" }}>◌</span>
            : agent.icon}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#1A1410", fontFamily: "'Georgia', serif" }}>
            {agent.name}
          </div>
          <div style={{ fontSize: 12, color: "#8A7E74" }}>{agent.role}</div>
        </div>
        {result && (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              onClick={(e) => { e.stopPropagation(); copy(); }}
              style={{
                background: "transparent", border: `1px solid ${agent.color}`,
                borderRadius: 6, padding: "3px 10px", fontSize: 11,
                color: agent.color, cursor: "pointer", fontFamily: "'Georgia', serif",
              }}
            >
              {copied ? "Copied!" : "Copy"}
            </button>
            <span style={{ fontSize: 11, color: agent.color, fontWeight: 600 }}>
              {expanded ? "▲" : "▼"}
            </span>
          </div>
        )}
        {isActive && <div style={{ fontSize: 11, color: agent.color, fontWeight: 600 }}>Working...</div>}
      </div>

      {expanded && result && (
        <div style={{
          marginTop: 14, paddingTop: 14,
          borderTop: `1px solid ${agent.color}33`,
          fontSize: 13, color: "#2A2018", lineHeight: 1.75,
          whiteSpace: "pre-wrap", fontFamily: "'Georgia', serif",
          maxHeight: 450, overflowY: "auto",
        }}>
          {result}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [apiKey, setApiKey] = useState(null);
  const [keyLoaded, setKeyLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [client, setClient] = useState("");
  const [phase, setPhase] = useState("idle");
  const [routing, setRouting] = useState(null);
  const [agentResults, setAgentResults] = useState({});
  const [activeAgents, setActiveAgents] = useState([]);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    keyStore.get().then((saved) => {
      if (saved) setApiKey(saved);
      setKeyLoaded(true);
    });
  }, []);

  const saveKey = (key) => {
    keyStore.set(key);
    setApiKey(key);
  };

  const changeKey = () => {
    keyStore.clear();
    setApiKey(null);
  };

  const reset = () => {
    setPhase("idle");
    setRouting(null);
    setAgentResults({});
    setActiveAgents([]);
    setError(null);
    setInput("");
    setClient("");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const run = async () => {
    if (!input.trim() || phase !== "idle") return;
    setError(null);
    setPhase("routing");

    const fullInput = client.trim()
      ? `Client: ${client.trim()}\nRequest: ${input.trim()}`
      : input.trim();

    try {
      const routingRaw = await callClaude(apiKey, ORCHESTRATOR_PROMPT, fullInput);
      let routingData;
      try {
        routingData = JSON.parse(routingRaw.replace(/```json|```/g, "").trim());
      } catch {
        throw new Error("Orchestrator returned invalid response. Try again.");
      }

      setRouting(routingData);
      setPhase("working");
      setActiveAgents(routingData.agents);

      await Promise.all(
        routingData.agents.map(async (agentId) => {
          const agent = AGENTS[agentId];
          if (!agent?.systemPrompt) return;
          const task = routingData.taskForEach[agentId] || input;
          const fullTask = `Original request: "${fullInput}"\n\nYour specific task: ${task}`;
          try {
            const result = await callClaude(apiKey, agent.systemPrompt, fullTask);
            setAgentResults((prev) => ({ ...prev, [agentId]: result }));
          } catch (err) {
            setAgentResults((prev) => ({ ...prev, [agentId]: `Error: ${err.message}` }));
          }
          setActiveAgents((prev) => prev.filter((id) => id !== agentId));
        })
      );

      setPhase("done");
      setActiveAgents([]);
    } catch (err) {
      setError(err.message);
      setPhase("idle");
    }
  };

  if (!keyLoaded) return null;
  if (!apiKey) return <ApiKeyScreen onSave={saveKey} />;

  const suggestedPrompts = [
    "Find keyword opportunities for personal loan comparison pages",
    "Audit my hospital homepage for technical SEO issues",
    "Build a content brief for 'best mutual funds in India 2026'",
    "Find link building opportunities for a fintech blog",
    "Analyze SERP competition for 'health insurance for family'",
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#F5EFE8", fontFamily: "'Georgia', serif", padding: "28px 16px" }}>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .fade-in { animation: fadeIn 0.35s ease forwards; }
        textarea:focus, input:focus { outline: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #C8B89A; border-radius: 2px; }
      `}</style>

      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10, background: "#C17B4E",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18, color: "white",
            }}>✦</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: "#1A1410" }}>Claude SEO Team</div>
              <div style={{ fontSize: 12, color: "#8A7E74" }}>5 specialist agents</div>
            </div>
          </div>
          <button
            onClick={changeKey}
            style={{
              background: "transparent", border: "1px solid #D4CDC6",
              borderRadius: 6, padding: "5px 12px", fontSize: 12,
              color: "#8A7E74", cursor: "pointer", fontFamily: "'Georgia', serif",
            }}
          >
            Change Key
          </button>
        </div>

        {/* Input */}
        {phase === "idle" && (
          <div className="fade-in">
            <div style={{
              background: "white", borderRadius: 14, border: "1.5px solid #E0D4C8",
              padding: "18px 20px", marginBottom: 14,
              boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
            }}>
              <input
                type="text"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Client name (optional)"
                style={{
                  width: "100%", border: "none", borderBottom: "1px solid #F0E8E0",
                  padding: "0 0 10px", marginBottom: 12, fontSize: 13,
                  color: "#5A4E44", background: "transparent",
                  fontFamily: "'Georgia', serif", boxSizing: "border-box",
                }}
              />
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), run())}
                placeholder="What do you need? e.g. 'Find keyword opportunities for a bank credit card page'"
                style={{
                  width: "100%", border: "none", resize: "none", fontSize: 15,
                  color: "#1A1410", background: "transparent",
                  fontFamily: "'Georgia', serif", lineHeight: 1.6,
                  minHeight: 68, boxSizing: "border-box",
                }}
                rows={3}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                <button
                  onClick={run}
                  disabled={!input.trim()}
                  style={{
                    background: input.trim() ? "#C17B4E" : "#D4CDC6",
                    color: "white", border: "none", borderRadius: 8,
                    padding: "9px 22px", fontSize: 13, fontWeight: 700,
                    cursor: input.trim() ? "pointer" : "not-allowed",
                    fontFamily: "'Georgia', serif",
                  }}
                >
                  Deploy Team →
                </button>
              </div>
            </div>

            <div style={{ marginBottom: 28 }}>
              <div style={{ fontSize: 11, color: "#9A8E84", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.8px" }}>
                Try these
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {suggestedPrompts.map((p) => (
                  <button key={p} onClick={() => setInput(p)} style={{
                    background: "white", border: "1px solid #E0D4C8", borderRadius: 20,
                    padding: "6px 13px", fontSize: 12, color: "#5A4E44",
                    cursor: "pointer", fontFamily: "'Georgia', serif",
                  }}>
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Team roster */}
            <div>
              <div style={{ fontSize: 11, color: "#9A8E84", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.8px" }}>
                Your Team
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {Object.values(AGENTS).map((agent) => (
                  <div key={agent.id} style={{
                    background: "white", border: "1px solid #E8E0D8",
                    borderRadius: 10, padding: "12px 16px",
                    display: "flex", alignItems: "center", gap: 12,
                  }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: "50%", background: agent.color,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "white", fontSize: 13, flexShrink: 0,
                    }}>{agent.icon}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: "#1A1410" }}>{agent.name}</div>
                      <div style={{ fontSize: 12, color: "#8A7E74" }}>{agent.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Routing phase */}
        {phase === "routing" && (
          <div className="fade-in" style={{ textAlign: "center", padding: "32px 0" }}>
            <div style={{ fontSize: 28, marginBottom: 12, animation: "spin 2s linear infinite", display: "inline-block", color: "#C17B4E" }}>✦</div>
            <div style={{ fontSize: 14, color: "#7A6E64" }}>Orchestrator routing your request...</div>
          </div>
        )}

        {/* Routing banner */}
        {routing && (phase === "working" || phase === "done") && (
          <div className="fade-in" style={{
            background: "#1A1410", borderRadius: 10,
            padding: "12px 16px", marginBottom: 16,
            display: "flex", alignItems: "flex-start", gap: 10,
          }}>
            <span style={{ color: "#C17B4E", fontSize: 16 }}>✦</span>
            <div>
              <div style={{ fontSize: 11, color: "#C17B4E", fontWeight: 700, marginBottom: 3 }}>ORCHESTRATOR</div>
              <div style={{ fontSize: 13, color: "#E8DDD4", lineHeight: 1.5 }}>
                {routing.reasoning} — Deploying:{" "}
                <strong style={{ color: "white" }}>
                  {routing.agents.map((id) => AGENTS[id]?.name).join(", ")}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Agent cards */}
        {(phase === "working" || phase === "done") && routing && (
          <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {routing.agents.map((agentId) => {
              const agent = AGENTS[agentId];
              if (!agent) return null;
              return (
                <AgentCard
                  key={agentId}
                  agent={agent}
                  isActive={activeAgents.includes(agentId)}
                  result={agentResults[agentId]}
                />
              );
            })}
          </div>
        )}

        {/* Done */}
        {phase === "done" && (
          <div className="fade-in" style={{ marginTop: 20, textAlign: "center" }}>
            <button onClick={reset} style={{
              background: "white", border: "1.5px solid #C17B4E",
              borderRadius: 8, padding: "9px 22px", fontSize: 13,
              fontWeight: 700, cursor: "pointer", color: "#C17B4E",
              fontFamily: "'Georgia', serif",
            }}>
              ← New Request
            </button>
          </div>
        )}

        {error && (
          <div style={{
            background: "#FDF2F2", border: "1px solid #C05757",
            borderRadius: 8, padding: "12px 16px", color: "#C05757",
            fontSize: 13, marginTop: 12,
          }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
