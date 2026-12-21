migrate(
  (app) => {
    // Listagem e visualização restritas aos registros do restaurante do usuário autenticado.
    // Dono (restaurante) enxerga pelo próprio id; equipe enxerga pelo restaurant_id do seu cadastro.
    // Regras literais por coleção, sempre exigindo @request.auth.

    const bar = app.findCollectionByNameOrId('bar_orders')
    bar.listRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    bar.viewRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(bar)

    const kitchen = app.findCollectionByNameOrId('kitchen_orders')
    kitchen.listRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    kitchen.viewRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(kitchen)

    const users = app.findCollectionByNameOrId('users')
    users.listRule =
      "@request.auth.id != '' && (id = @request.auth.id || id = @request.auth.restaurant_id || restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    users.viewRule =
      "@request.auth.id != '' && (id = @request.auth.id || id = @request.auth.restaurant_id || restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(users)

    const bpo = app.findCollectionByNameOrId('bpo_clients')
    bpo.listRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    bpo.viewRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(bpo)

    const campaigns = app.findCollectionByNameOrId('collective_campaigns')
    campaigns.listRule = "@request.auth.id != ''"
    campaigns.viewRule = "@request.auth.id != ''"
    app.save(campaigns)

    const corders = app.findCollectionByNameOrId('collective_orders')
    corders.listRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    corders.viewRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(corders)

    const daily = app.findCollectionByNameOrId('daily_consumptions')
    daily.listRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    daily.viewRule =
      "@request.auth.id != '' && (restaurant_id = @request.auth.id || (@request.auth.restaurant_id != '' && restaurant_id = @request.auth.restaurant_id))"
    app.save(daily)

    const menu = app.findCollectionByNameOrId('menu_items')
    menu.listRule =
      "@request.auth.id != '' && (user_id = @request.auth.id || (@request.auth.restaurant_id != '' && user_id = @request.auth.restaurant_id))"
    menu.viewRule =
      "@request.auth.id != '' && (user_id = @request.auth.id || (@request.auth.restaurant_id != '' && user_id = @request.auth.restaurant_id))"
    app.save(menu)

    const inv = app.findCollectionByNameOrId('inventory')
    inv.listRule =
      "@request.auth.id != '' && (user_id = @request.auth.id || (@request.auth.restaurant_id != '' && user_id = @request.auth.restaurant_id))"
    inv.viewRule =
      "@request.auth.id != '' && (user_id = @request.auth.id || (@request.auth.restaurant_id != '' && user_id = @request.auth.restaurant_id))"
    app.save(inv)
  },
  (app) => {
    // Restaura as regras anteriores (apenas exigir autenticação).
    const names = [
      'bar_orders',
      'kitchen_orders',
      'users',
      'bpo_clients',
      'collective_campaigns',
      'collective_orders',
      'daily_consumptions',
      'menu_items',
      'inventory',
    ]
    for (const name of names) {
      const col = app.findCollectionByNameOrId(name)
      col.listRule = "@request.auth.id != ''"
      col.viewRule = "@request.auth.id != ''"
      app.save(col)
    }
  },
)
