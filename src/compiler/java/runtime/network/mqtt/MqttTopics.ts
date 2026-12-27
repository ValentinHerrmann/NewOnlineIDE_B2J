/**
 * Does the topic of a message match a subscribed topic filter (MQTT 3.1.1, 4.7)? "+" stands for one level,
 * "#" (the last level of the filter) for any number of levels including none: "a/#" also matches "a". Topics
 * starting with "$" aren't matched by filters starting with a wildcard.
 */
export function topicMatches(filter: string, topic: string): boolean {
    const filterLevels = filter.split("/");
    const topicLevels = topic.split("/");

    if (topic.startsWith("$") && (filterLevels[0] == "#" || filterLevels[0] == "+")) return false;

    for (let i = 0; i < filterLevels.length; i++) {
        if (filterLevels[i] == "#") return true;
        if (i >= topicLevels.length) return false;
        if (filterLevels[i] != "+" && filterLevels[i] != topicLevels[i]) return false;
    }

    return filterLevels.length == topicLevels.length;
}
