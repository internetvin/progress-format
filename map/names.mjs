// Finds open stops whose names could be taken for finished. The map is still drawn: this only asks for a better name.
const verbs = new Set(`add agree answer apply arrange ask back book bring build buy call cancel cash change check choose clean clear close
collect compare complete confirm connect cook cover create cut decide deliver design do draft draw drop earn eat edit enter export fill film
find finish fit fix freeze gather get give go grow hang help hire hold import improve install interview invest investigate invite join keep
launch lay learn let list make map measure meet mix mop move name open order organize pack paint pass pay pick plan plant play post practise
practice prepare print protect prove publish pull put raise reach read rebuild record reduce remove renew repair replace research reserve rest
return review ride run save schedule sell send set settle share ship shoot show sign sleep solve sort speak spend split start stop store stream
study submit switch take talk teach test tidy track train transfer travel trim try turn update upgrade use vacuum visit walk wash watch wire
work write`.split(/\s+/));

export function soundsFinished(whys) {
  return whys.flatMap((w) => w.stops).filter((s) => !s.done && !s.dropped && !verbs.has(s.name.toLowerCase().split(/[^a-z]/)[0]))
    .map((s) => `${s.id} "${s.name}" could be taken for finished. Start it with what's still to do, like "Clear out the garage" and not "Cleared-out garage".`);
}
