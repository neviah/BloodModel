extends Node3D
## Assign three aligned children and drive the Full animation player only.
## All three levels follow the Full skeleton including modifier output.
@export var full: Node3D
@export var game: Node3D
@export var distance: Node3D
@export_range(0.001, 1000.0) var height_metres := 1.8
@export_range(0.001, 1.0) var full_fraction := 0.56
@export_range(0.001, 1.0) var game_fraction := 0.25
@export_range(0.0, 0.2) var hysteresis := 0.05

var active_level := -1
var _groups: Array = []

func _ready() -> void:
    set_process(false)
    if not full or not game or not distance or full == game or game == distance or full == distance or full_fraction <= game_fraction:
        push_error("BloodModelLOD requires three distinct sibling levels and descending thresholds.")
        return
    var rigs := full.find_children("*", "Skeleton3D", true, false)
    if rigs.size() > 1:
        push_error("Supply one skeleton per import.")
        return
    for layer in [full, game, distance]:
        if layer.get_parent() != self or not layer.transform.is_equal_approx(full.transform):
            push_error("Use identical local transforms for Full, Game and Distance.")
            return
        var geometry: Array = layer.find_children("*", "MeshInstance3D", true, false)
        var skeletons: Array = layer.find_children("*", "Skeleton3D", true, false)
        if not geometry.size() or skeletons.size() != rigs.size():
            push_error("Missing geometry or different skeletons.")
            return
        _groups.append(geometry)
        if layer == full or rigs.is_empty():
            continue
        var base: Skeleton3D = rigs[0]
        var other: Skeleton3D = skeletons[0]
        if base.get_bone_count() != other.get_bone_count():
            push_error("Skeleton sizes differ.")
            return
        for i in base.get_bone_count():
            if base.get_bone_name(i) != other.get_bone_name(i) or base.get_bone_parent(i) != other.get_bone_parent(i) or not base.get_bone_rest(i).is_equal_approx(other.get_bone_rest(i)):
                push_error("Bind pose mismatch at bone %d" % i)
                return
    for level in [1, 2]:
        for mesh in _groups[level]:
            if not rigs.is_empty() and mesh.skin:
                mesh.skeleton = mesh.get_path_to(rigs[0])
    for layer in [game, distance]:
        for player in layer.find_children("*", "AnimationPlayer", true, false):
            player.active = false
    select_fraction(1.0)
    set_process(true)

func select_fraction(fraction: float) -> void:
    var near_cut := full_fraction * (1.0 - hysteresis if active_level <= 0 else 1.0 + hysteresis)
    var far_cut := game_fraction * (1.0 + hysteresis if active_level == 2 else 1.0 - hysteresis)
    var level := 2 if fraction < far_cut else (1 if fraction < near_cut else 0)
    if active_level == level or _groups.size() != 3:
        return
    active_level = level
    for i in 3:
        for mesh in _groups[i]:
            mesh.visible = i == level

func _process(_delta: float) -> void:
    var camera := get_viewport().get_camera_3d()
    if not camera:
        return
    var h := height_metres * full.global_basis.y.length()
    var center := full.global_position + full.global_basis.y * (height_metres * 0.5)
    if camera.is_position_behind(center):
        return
    var half_height := camera.global_basis.y.normalized() * (0.5 * h)
    var a := camera.unproject_position(center + half_height)
    var b := camera.unproject_position(center - half_height)
    select_fraction(a.distance_to(b) / maxf(1.0, get_viewport().get_visible_rect().size.y))
