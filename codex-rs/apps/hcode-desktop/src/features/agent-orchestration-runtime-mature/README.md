# Agent Orchestration Runtime Mature

Mount `AgentOrchestrationRuntime` with a controller from `createAgentOrchestrationController`. The host injects its existing `thread/list`, `thread/read`, approval, usage, and event adapters.

Only thread list/read are required. Parent-child delegation, create/stop controls, approval aggregation, runtime events, and usage/cost visibility are unavailable until a real runtime adapter is injected. No thread, subagent, approval, cost, or state is synthesized by this module.
