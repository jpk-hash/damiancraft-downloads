extends Node3D
var host: Node3D
var bridge: JavaScriptObject
var connected: bool=false
var owner_authorized: bool=false
var special_enabled: bool=false
var typing: bool=false
var room: String=""
var own_id: String=""
var remotes: Dictionary={}
var clock: float=0
var send_clock: float=0
var status_text: String="Offline"

func setup(game: Node3D) -> void:
    host=game
    if OS.has_feature("web"):
        bridge=JavaScriptBridge.get_interface("GCDOnline")
        if bridge==null:push_error("GTA 7: Online-Oberfläche fehlt. Bitte die Seite neu laden.")

func set_menu(opened: bool) -> void:
    if bridge!=null:bridge.setMenu(opened)

func show_lobby() -> void:
    if bridge!=null:
        host.close_menu();bridge.openLobby()
    else:
        host.page("Online-Revier")
        host.text_line("Gemeinsam spielen und chatten funktioniert in der Browser-Version.",18)
        host.button("Browser-Version öffnen",func():OS.shell_open("https://jpk-hash.github.io/damiancraft-downloads/damiancity/"))
        host.button("Zurück",host.menu)

func _process(delta: float) -> void:
    if not host.startup_ready:return
    clock+=delta;send_clock+=delta
    if bridge!=null:
        var events: Variant=JSON.parse_string(str(bridge.poll()))
        if events is Array:
            for event in events:
                if event is Dictionary:receive_event(event)
        if connected and send_clock>=.10:
            send_clock=0
            bridge.publish(JSON.stringify(local_state()))
    for id in remotes:
        var remote: Dictionary=remotes[id]
        var root: Node3D=remote["root"]
        root.visible=bool(remote.get("received",false)) and root.position.distance_squared_to(host.player.position)<170*170
        if not remote.get("received",false):continue
        var factor: float=1-exp(-delta*15)
        root.position=root.position.lerp(remote["target"],factor)
        root.rotation.y=lerp_angle(root.rotation.y,float(remote["yaw"]),factor)
        var amount: float=1.0 if remote["moving"] and remote["ride"]=="" else 0.0
        host.life.animate_limbs(remote["model"].get_meta("limbs",[]),clock*8,amount)
        remote["model"].visible=remote["ride"]==""

func local_state() -> Dictionary:
    var yaw: float=host.player.rotation.y
    var ride: String=""
    var moving: bool=Vector2(host.player.velocity.x,host.player.velocity.z).length()>.2 and not host.panel.visible and not typing
    if host.street.driving:
        ride="bike" if host.street.bike_mode else "car";yaw=host.street.car.rotation.y;moving=absf(host.street.speed)>.2
    elif host.emergency.driving:ride=host.emergency.role;yaw=host.emergency.service_car.rotation.y
    elif host.bus.riding:ride="bus"
    return {"p":[host.player.position.x,host.player.position.y,host.player.position.z],"yaw":yaw,"skin":host.avatar.skin,"moving":moving,"ride":ride,"fly":false}

func receive_event(event: Dictionary) -> void:
    match str(event.get("kind","")):
        "typing":
            typing=bool(event.get("active",false))
            # Release held movement keys before an HTML field captures key-up.
            if typing:
                for key in [KEY_W,KEY_A,KEY_S,KEY_D,KEY_SHIFT,KEY_CTRL,KEY_SPACE,KEY_Q]:
                    var release:=InputEventKey.new();release.keycode=key;release.pressed=false;Input.parse_input_event(release)
            Input.mouse_mode=Input.MOUSE_MODE_VISIBLE if typing or host.panel.visible else Input.MOUSE_MODE_CAPTURED
        "status":status_text=str(event.get("text","Offline"))
        "joined":
            connected=true;room=str(event.get("room",""));own_id=str(event.get("id",""))
            if not host.street.driving and not host.bus.riding and not host.emergency.driving and not host.lift_riding:
                host.player.position=Vector3(-14,125.3,18+remotes.size()*2.2);host.player.velocity=Vector3.ZERO;host.world.refresh()
            host.notify("Online-Revier "+room+" · T: Chat · Treffpunkt auf dem Gehweg")
        "disconnected":
            connected=false;room="";own_id=""
            for remote in remotes.values():remote["root"].queue_free()
            remotes.clear()
        "left":
            var id: String=str(event.get("id",""))
            if remotes.has(id):remotes[id]["root"].queue_free();remotes.erase(id)
        "player":
            var id: String=str(event.get("id",""))
            if id!="" and id!=own_id and not remotes.has(id) and remotes.size()<3:create_remote(id,str(event.get("name","Pfote")),1)
        "state":receive_state(event)

func receive_state(event: Dictionary) -> void:
    var id: String=str(event.get("id",""))
    var values: Variant=event.get("p")
    if id=="" or id==own_id or not values is Array or values.size()!=3:return
    for value in values:
        if not typeof(value) in [TYPE_INT,TYPE_FLOAT] or not is_finite(float(value)):return
    var target:=Vector3(float(values[0]),float(values[1]),float(values[2]))
    if absf(target.x)>2200 or absf(target.z)>2200 or target.y<110 or target.y>700:return
    if not typeof(event.get("yaw",0)) in [TYPE_INT,TYPE_FLOAT] or not is_finite(float(event.get("yaw",0))):return
    var skin: int=clampi(int(event.get("skin",1)),0,11)
    if not remotes.has(id):
        if remotes.size()>=3:return
        create_remote(id,str(event.get("name","Pfote")),skin)
    var remote: Dictionary=remotes[id]
    if remote["skin"]!=skin and clock-float(remote.get("skin_changed",-10))>2:
        rebuild_dog(remote,skin);remote["skin_changed"]=clock
    if not remote.get("received",false) or remote["root"].position.distance_to(target)>25:remote["root"].position=target
    remote["target"]=target;remote["yaw"]=float(event.get("yaw",0));remote["moving"]=bool(event.get("moving",false));remote["received"]=true
    var ride: String=str(event.get("ride",""))
    if not ride in ["car","bike","bus","fire","police"]:ride=""
    if remote["ride"]!=ride:update_ride(remote,ride)

func create_remote(id: String,display_name: String,skin: int) -> void:
    var root:=Node3D.new();root.name="OnlinePlayer";root.visible=false;add_child(root)
    var tag:=Label3D.new();tag.text=display_name.left(20);tag.position.y=2.25;tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED;tag.font_size=26;tag.pixel_size=.007;tag.outline_size=5
    tag.modulate=Color("a0e8e1");root.add_child(tag)
    var remote: Dictionary={"root":root,"name":display_name,"tag":tag,"skin":skin,"model":null,"rig":{},"target":Vector3.ZERO,"yaw":0.0,"moving":false,"ride":"","vehicle":null,"received":false}
    rebuild_dog(remote,skin);remotes[id]=remote

func rebuild_dog(remote: Dictionary,skin: int) -> void:
    if is_instance_valid(remote["model"]):remote["model"].queue_free()
    var model: Node3D=host.life.make_avatar(remote["root"],skin)
    remote["model"]=model;remote["skin"]=skin

func update_ride(remote: Dictionary,ride: String) -> void:
    if is_instance_valid(remote["vehicle"]):remote["vehicle"].queue_free()
    remote["vehicle"]=null;remote["ride"]=ride
    if ride=="":return
    var vehicle:=Node3D.new();remote["root"].add_child(vehicle)
    if ride=="bike":host.life.bike_model(vehicle,Color("69a5ba"),1,false)
    else:host.life.car_model(vehicle,Color("e2e9e9") if ride=="police" else Color("46778c"),2,true)
    # Remote vehicles are visual representations; traffic and jobs remain local.
    host.life.bake_vehicle(vehicle,"gcd_online_"+ride)
    vehicle.position=Vector3(.37,-.05,-.06);remote["vehicle"]=vehicle

func effect(action: String,point: Vector3) -> void:
    if bridge!=null and connected:bridge.effect(JSON.stringify({"action":action,"p":[point.x,point.y,point.z]}))
