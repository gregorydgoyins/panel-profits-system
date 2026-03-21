export class Client {
  constructor({ id, archetype, capital, psychology, house }) {
    this.id = id;
    this.archetype = archetype;
    this.capital = capital;
    this.psychology = psychology;
    this.house = house;
    this.conviction = 0.5;
    this.trust = 0.5;
  }
}

export class Broker {
  constructor({ id, house, skill, reputation }) {
    this.id = id;
    this.house = house;
    this.skill = skill;
    this.reputation = reputation;
  }
}

export class SeniorBroker extends Broker {
  constructor(opts) {
    super(opts);
    this.dealAccess = true;
  }
}

export class Firm {
  constructor({ id, house, capitalPool, assetBias, clocks }) {
    this.id = id;
    this.house = house;
    this.capitalPool = capitalPool;
    this.assetBias = assetBias;
    this.clocks = clocks;
  }
}
