const {factories} = require('@strapi/strapi');

module.exports = factories.createCoreRouter('api::presupuesto.presupuesto', {only: ['find', 'update']});
