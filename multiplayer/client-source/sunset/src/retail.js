import { banks } from './places.js'
const staff = ['Ash', 'Mika', 'Kit', 'Rio', 'Lou', 'Sasha', 'Nico', 'Lex', 'Drew', 'Indy', 'Nia', 'Cruz']
export function shopping({ progress, $, show, close, toast, fx, hero, garage, gear }) {
  const save = () => localStorage.setItem('sd-jobs', JSON.stringify(progress))
  const equip = () => (hero.userData.pack.visible = !!progress.wear)
  equip()
  function arcade() {
    show(
      'Quick draw',
      '<p>Tap the button when it turns green. Beat 450 ms for $100. Early taps lose the round.</p><button class="gold" id="react"><span>Wait…</span></button>',
    )
    const key = $('react')
    let go
    const pending = setTimeout(
      () => {
        key.style.background = '#63f4a9'
        key.firstChild.textContent = 'Tap now'
        go = performance.now()
        fx(520, 810, 0.11)
      },
      1000 + Math.random() * 2400,
    )
    $('panel').addEventListener('close', () => clearTimeout(pending), { once: true })
    key.onclick = () => {
      const elapsed = Math.round(performance.now() - go)
      close()
      if (!go) return toast('Too early · Try again')
      if (elapsed <= 450) {
        progress.cash += 100
        save()
        fx(600, 1200, 0.26)
      }
      toast(elapsed + ' ms · ' + (elapsed <= 450 ? '+$100' : 'Try again'))
    }
  }
  return function browse(store) {
    const { id, branch, type, name } = store
    const district = store.district ?? banks[branch].district
    const offersByType = {
      dealer: garage.models.map((m, i) => [
        m.name + ' · ' + m.desc,
        i && !progress.owned?.includes(i) ? m.price : 0,
        () => garage.setModel(i),
        i === (progress.model || 0),
      ]),
      arms: [
        ...gear.items(),
        ['Body armor · 50', 280, () => (progress.armor = 50), (progress.armor || 0) >= 50],
      ],
      diner: [
        ['Pancakes · +35 HP', 30, () => (progress.health = Math.min(100, (progress.health ?? 100) + 35))],
        [
          'Burger combo · Full health + 5 min sprint',
          90,
          () => {
            progress.health = 100
            progress.runUntil = Math.max(progress.runUntil || 0, Date.now() + 300000)
          },
        ],
      ],
      pharmacy: [
        ['First aid · Full health', 75, () => (progress.health = 100), (progress.health ?? 100) >= 100],
        ['Medkit · Use with H', 90, () => (progress.kits = (progress.kits || 0) + 1)],
      ],
    }
    if (offersByType[type]) {
      const items = offersByType[type]
      show(
        name,
        '<small>' +
          district +
          ' · $' +
          progress.cash.toLocaleString() +
          '</small><div class="list goods">' +
          items
            .map(
              ([label, price, fn, owned], i) =>
                '<button id="item' +
                i +
                '" ' +
                (owned || progress.cash < price ? 'disabled' : '') +
                '>' +
                label +
                '<b>' +
                (owned ? 'Equipped' : price ? '$' + price.toLocaleString() : 'Free') +
                '</b></button>',
            )
            .join('') +
          '</div>' +
          (type === 'dealer'
            ? '<p>Trade in at your current parking spot. Switch owned models for free.</p>'
            : ''),
      )
      items.forEach(
        ([label, price, use, owned], i) =>
          ($('item' + i).onclick = () => {
            if (owned || progress.cash < price) return
            progress.cash -= price
            use()
            save()
            close()
            fx(360, 930, 0.28)
            toast(label + ' · ' + (price ? '−$' + price : 'Ready'))
          }),
      )
      return
    }
    const collected = progress.charms?.includes(branch)
    const offers = {
      cafe: [
        'House espresso',
        0,
        'Sprint 25% faster for 90 seconds.',
        () => (progress.runUntil = Math.max(progress.runUntil || 0, Date.now() + 90000)),
      ],
      garage: [
        'Turbo kit',
        700,
        'Raise your vehicle’s top speed by 29 km/h.',
        () => (progress.tuned = true),
        progress.tuned,
      ],
      fashion: [
        progress.wear ? 'Stow backpack' : progress.pack ? 'Wear backpack' : 'Black backpack',
        progress.pack ? 0 : 120,
        'Wear it while exploring the island.',
        () => {
          progress.pack = true
          progress.wear = !progress.wear
          equip()
        },
      ],
      market: [
        'Trail mix',
        40,
        'Sprint 25% faster for 10 minutes.',
        () => (progress.runUntil = Math.max(progress.runUntil || 0, Date.now() + 600000)),
      ],
      arcade: ['Quick draw', 0, 'Win $100 in a reaction challenge.', arcade],
      jewels: [
        district + ' charm',
        150,
        'Collect all seven island charms for a $2,000 bonus. You own ' +
          (progress.charms?.length || 0) +
          '/7.',
        () => {
          progress.charms ??= []
          progress.charms.push(branch)
          if (progress.charms.length === 7) {
            progress.cash += 2000
            return 'Full collection · +$2,000'
          }
        },
        collected,
      ],
    }
    const [item, price, description, use, owned] = offers[type]
    const disabled = owned || price > progress.cash
    const action = owned
      ? 'Already owned'
      : disabled
        ? 'Need $' + (price - progress.cash)
        : price
          ? 'Buy for $' + price
          : type === 'arcade'
            ? 'Play free'
            : 'Take free'
    show(
      name,
      '<small>' +
        staff[(id * 5 + branch) % staff.length] +
        ' · ' +
        district +
        '</small><p><b>' +
        item +
        '</b><br>' +
        description +
        '</p><button id="buy" class="gold" ' +
        (disabled ? 'disabled' : '') +
        '><span>' +
        action +
        '</span></button><p class="note">Wallet · $' +
        progress.cash.toLocaleString() +
        '</p>',
    )
    if (type === 'garage') {
      const repair = document.createElement('button')
      repair.textContent = 'Repair vehicle · Free'
      repair.onclick = () => {
        garage.repair()
        close()
      }
      $('buy').after(repair)
    }
    $('buy').onclick = () => {
      if (disabled) return
      if (type === 'arcade') return arcade()
      progress.cash -= price
      const message = use()
      save()
      close()
      fx(360, 930, 0.28)
      toast(typeof message === 'string' ? message : item + ' · ' + (price ? '−$' + price : description))
    }
  }
}
