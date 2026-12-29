# encoding: UTF-8
# SPDX-License-Identifier: MIT
# Run outside SketchUp: ruby plugins/sketchup/test_import.rb [model.json]
# Pass "-" for an /api/3d/parse response via stdin.
raise 'Run this test outside SketchUp' if defined?(Sketchup)
$LOADED_FEATURES << 'sketchup.rb'
def file_loaded?(_path)
  true
end
require_relative 'farmhouse_plan_to_sketchup/main'

module Geom
  Point3d = Struct.new(:x, :y, :z)
end
module UI
  def self.messagebox(_summary); end
end
module Sketchup
  Color = Struct.new(:r, :g, :b)
  Face = Struct.new(:material, :back_material)
  class Group
    attr_accessor :name, :faces
    attr_reader :groups
    def initialize
      @groups = []
      @faces = 0
    end
    def entities
      self
    end
    def add_group
      @groups << Group.new
      @groups.last
    end
    def add_face(points)
      raise 'Bad face' if points.length < 3
      @faces += 1
      Face.new
    end
  end
  class Model < Group
    def materials
      Hash.new { |h, k| h[k] = Object.new }
    end
    def start_operation(*_args); end
    def commit_operation; end
    def abort_operation; end
  end
  def self.active_model
    @model ||= Model.new
  end
end

api = FarmhousePlanTo3D
meshes = [[-1, 'Patio'], [0, 'Slab'], [0, 'Step'], [0, 'Furniture'],
          [1, 'Wall'], [1, 'Ceiling'], [2, 'Roof']].map do |level, name|
  { 'level' => level, 'name' => name, 'v' => [[0,0,0],[1,0,0],[1,1,0]], 'f' => [[0,1,2]] }
end
example = { 'measured' => { 'meshes' => meshes, 'floors' => 2 } }
expected = { all: meshes.map { |g| g['name'] }, building: %w[Slab Step Furniture Wall Ceiling Roof],
             site: %w[Patio], roof: %w[Roof], floor: %w[Step Wall] }
expected.each do |scope, names|
  api.build_scene(example, 'test', scope: scope, floor: 1)
  actual = Sketchup.active_model.groups.last.groups.flat_map(&:groups).map { |g| g.name.split('_').last }
  raise "#{scope}: #{actual.inspect}" unless actual == names
end
raise 'Furniture switch' unless api.select_meshes(meshes, 2, :floor, 0, false).map { |g| g['name'] } == %w[Slab Step]
[:floor, :roof].each do |scope|
  begin
    api.build_scene({ 'floors' => 2, 'measured' => { 'meshes' => [meshes[2]] } }, 'missing', scope: scope, floor: 1)
    raise 'Empty selection imported'
  rescue FarmhousePlanTo3D::ServiceError
    raise 'Partial import' unless Sketchup.active_model.groups.length == 5
  end
end
puts '5 scopes, stair connection, furniture and missing geometry OK'
if ARGV[0]
  data = JSON.parse(ARGV[0] == '-' ? STDIN.read : File.read(ARGV[0]))
  api::SCOPES.each_value do |scope|
    api.build_scene(data, 'sample', scope: scope, floor: api.storeys(data) - 1)
    groups = Sketchup.active_model.groups.last.groups.flat_map(&:groups)
    puts "#{scope}: #{groups.length} groups, #{groups.sum(&:faces)} faces"
  end
end
