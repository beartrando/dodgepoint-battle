export const messageConsumersConfig: Record<string, string> = {
    battleUpdated: process.env.MESSAGE_CONSUMER_TOPIC_BATTLE_UPDATED ?? 'engine.battle_updated',
    battleTerminated: process.env.MESSAGE_CONSUMER_TOPIC_BATTLE_TERMINATED ?? 'engine.battle_terminated',
    battleProperties: process.env.MESSAGE_CONSUMER_TOPIC_BATTLE_PROPERTIES ?? 'engine.battle_properties',
    matchmakingMatched: process.env.MESSAGE_CONSUMER_TOPIC_MATCHMAKING_MATCHED ?? 'matchmaking.matched',
};

export default messageConsumersConfig;
