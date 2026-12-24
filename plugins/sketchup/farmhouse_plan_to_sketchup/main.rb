# encoding: UTF-8
# SPDX-License-Identifier: MIT
#
# 农房平面图转 3D · SketchUp 扩展
# 通过本机 farmhouse-plan-to-3d 服务的 /api/3d/parse 接口获取实测几何，
# 用 SketchUp Ruby API 创建原生面、材质和按楼层组织的组。

require 'sketchup.rb'
require 'net/http'
require 'uri'
require 'json'
require 'timeout'

module FarmhousePlanTo3D
  DEFAULT_SERVICE_URL = 'http://127.0.0.1:8770'.freeze
  DOCS_URL = 'https://uhu-523.github.io/farmhouse-plan-to-3d/'.freeze
  SERVICE_KEY = 'farmhouse_plan_to_3d'.freeze
  METER_TO_INCH = 1.0 / 0.0254

  STYLE_LABELS = [
    ['原图风貌', nil],
    ['新中式 · 浅墙深框', 'xinzhongshi'],
    ['江南 · 木构披檐', 'xinjie'],
    ['浙东 · 青砖灰瓦', 'zhedong'],
    ['现代 · 浅灰真石漆', 'modern'],
    ['闽南式 · 红砖白石燕尾脊', 'minnan'],
    ['徽派 · 粉墙黛瓦马头墙', 'huizhou'],
    ['苏式园林 · 粉墙黛瓦', 'suzhou'],
    ['欧式 · 石材线脚与拱窗', 'european']
  ].freeze

  STYLE_COLORS = {
    'xinzhongshi' => {
      'wall' => [240, 235, 224], 'roof' => [51, 54, 59],
      'stone' => [184, 179, 171], 'trim' => [20, 20, 22]
    },
    'xinjie' => {
      'wall' => [245, 240, 230], 'roof' => [41, 43, 51],
      'stone' => [140, 130, 115], 'trim' => [23, 23, 23]
    },
    'zhedong' => {
      'wall' => [115, 120, 130], 'roof' => [46, 51, 61],
      'stone' => [140, 130, 115], 'trim' => [23, 23, 23]
    },
    'modern' => {
      'wall' => [212, 217, 222], 'roof' => [54, 61, 71],
      'stone' => [140, 130, 115], 'trim' => [23, 23, 23]
    },
    'minnan' => {
      'wall' => [156, 74, 56], 'roof' => [153, 69, 54],
      'stone' => [219, 209, 189], 'trim' => [219, 209, 189]
    },
    'huizhou' => {
      'wall' => [242, 240, 232], 'roof' => [140, 148, 158],
      'stone' => [184, 179, 171], 'trim' => [20, 20, 22]
    },
    'suzhou' => {
      'wall' => [242, 240, 232], 'roof' => [143, 150, 158],
      'stone' => [173, 173, 168], 'trim' => [20, 22, 23]
    },
    'european' => {
      'wall' => [232, 222, 207], 'roof' => [168, 179, 191],
      'stone' => [219, 209, 189], 'trim' => [77, 71, 64]
    }
  }.freeze

  MATERIAL_COLORS = {
    'frame' => [33, 33, 38],
    'glass' => [219, 237, 247],
    'wood' => [97, 66, 41],
    'brass' => [168, 133, 77],
    'tile' => [27, 26, 25],
    'grass' => [51, 87, 36],
    'leaf' => [33, 66, 26],
    'sage' => [51, 87, 31],
    'bark' => [77, 56, 36],
    'pave' => [140, 143, 153]
  }.freeze

  class ServiceError < StandardError
  end

  def self.normalize_url(value)
    value.to_s.strip.sub(%r{/+\z}, '')
  end

  def self.service_url
    value = Sketchup.read_default(SERVICE_KEY, 'service_url', DEFAULT_SERVICE_URL)
    normalize_url(value.nil? || value.to_s.strip.empty? ? DEFAULT_SERVICE_URL : value)
  end

  def self.check_service
    begin
      health = fetch_json(:get, '/api/health', nil, nil, 10)
      version = health['version'].to_s
      UI.messagebox("三维服务正常\n\n版本：#{version}\n地址：#{service_url}")
    rescue ServiceError => error
      UI.messagebox("检查失败：#{error.message}")
    end
  end

  def self.configure_service
    result = UI.inputbox(['三维服务地址'], [service_url], '服务设置')
    return unless result.is_a?(Array)

    value = normalize_url(result[0])
    begin
      uri = URI.parse(value)
      raise URI::InvalidURIError unless uri.scheme && uri.host
    rescue URI::InvalidURIError
      UI.messagebox("服务地址无效：\n#{value}")
      return
    end
    Sketchup.write_default(SERVICE_KEY, 'service_url', value)
    UI.messagebox("已保存三维服务地址：\n#{value}")
  end

  def self.import_pdf
    pdf_path = UI.openpanel('选择方案图集 PDF', nil, 'PDF|*.pdf||')
    return if pdf_path.nil?
    return if pdf_path.to_s.strip.empty?

    labels = STYLE_LABELS.map { |entry| entry[0] }
    result = UI.inputbox(
      ['建筑风貌'],
      ['原图风貌'],
      [labels.join('|')],
      '农房平面图转 3D'
    )
    return unless result.is_a?(Array)

    label = result[0].to_s
    entry = STYLE_LABELS.find { |pair| pair[0] == label }
    unless entry
      UI.messagebox("未识别的建筑风貌：\n#{label}")
      return
    end

    style_key = entry[1]
    begin
      data = fetch_model(pdf_path, style_key)
      build_scene(data, File.basename(pdf_path, '.*'))
    rescue ServiceError => error
      UI.messagebox("导入失败：#{error.message}")
    rescue StandardError => error
      puts("[Farmhouse] #{error.class}: #{error.message}")
      puts(error.backtrace.join("\n")) if error.backtrace
      UI.messagebox("导入失败：#{error.message}")
    end
  end

  def self.fetch_json(method, path, body = nil, content_type = nil, read_timeout = 60)
    base = service_url
    begin
      uri = URI.parse(base + path)
    rescue URI::InvalidURIError
      raise ServiceError, "三维服务地址无效：#{base}"
    end
    raise ServiceError, "三维服务地址无效：#{base}" unless uri.scheme && uri.host

    begin
      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = (uri.scheme == 'https')
      http.open_timeout = 5
      http.read_timeout = read_timeout
      request = method == :get ? Net::HTTP::Get.new(uri.request_uri) : Net::HTTP::Post.new(uri.request_uri)
      request['Content-Type'] = content_type if content_type
      request.body = body if body
      response = http.request(request)
      raw = response.body.to_s.dup.force_encoding('UTF-8')
      payload = nil
      begin
        payload = JSON.parse(raw)
      rescue JSON::ParserError
        payload = nil
      end
      if response.code.to_i >= 400
        detail = if payload.is_a?(Hash) && payload['error']
                   payload['error'].to_s
                 else
                   "HTTP #{response.code}"
                 end
        raise ServiceError, detail
      end
      unless payload.is_a?(Hash)
        raise ServiceError, '三维服务返回了无法解析的数据。'
      end
      payload
    rescue ServiceError
      raise
    rescue SocketError, Errno::ECONNREFUSED, SystemCallError, IOError, Timeout::Error => error
      raise ServiceError,
            "无法连接三维服务 #{base}：#{error.message}。请先运行 farmhouse-plan-to-3d 的 start.cmd。"
    rescue StandardError => error
      raise ServiceError, "三维服务请求失败：#{error.message}"
    end
  end

  def self.fetch_model(pdf_path, style_key)
    boundary = "----FarmhouseSketchUp#{rand(1_000_000_000)}"
    body = ''.b
    body << "--#{boundary}\r\n".b
    body << "Content-Disposition: form-data; name=\"file\"; filename=\"plan.pdf\"\r\n".b
    body << "Content-Type: application/pdf\r\n\r\n".b
    body << File.binread(pdf_path)
    body << "\r\n".b
    if style_key
      body << "--#{boundary}\r\n".b
      body << "Content-Disposition: form-data; name=\"preview_style\"\r\n\r\n".b
      body << style_key.to_s.b
      body << "\r\n".b
    end
    body << "--#{boundary}--\r\n".b
    fetch_json(
      :post, '/api/3d/parse', body,
      "multipart/form-data; boundary=#{boundary}", 300
    )
  end

  def self.level_label(level, floor_count)
    return '场地与庭院' if level == -1
    return "#{level + 1} 层" if level >= 0 && level < floor_count
    return '屋顶与檐口' if level == floor_count
    return "屋顶上部 #{level - floor_count}" if level > floor_count
    '其他'
  end

  def self.name_prefix(level, floor_count)
    return 'Site' if level == -1
    return "L#{level + 1}" if level >= 0 && level < floor_count
    return 'Roof' if level == floor_count
    return "Roof#{level - floor_count}" if level > floor_count
    'Other'
  end

  def self.material_color(style_key, material_key)
    style = STYLE_COLORS[style_key] || STYLE_COLORS['xinjie']
    key = material_key.to_s
    case key
    when 'wall', 'court'
      style['wall']
    when 'roof'
      style['roof']
    when 'stone'
      style['stone']
    when 'trim'
      style['trim']
    else
      MATERIAL_COLORS[key] || [140, 140, 140]
    end
  end

  def self.material_for(model, style_key, material_key, cache)
    key = material_key.to_s
    return cache[key] if cache.key?(key)

    name = "FH #{style_key} #{key}"
    material = model.materials[name]
    unless material
      material = model.materials.add(name)
      rgb = material_color(style_key, key)
      material.color = Sketchup::Color.new(rgb[0], rgb[1], rgb[2])
      if key == 'glass' && material.respond_to?(:alpha=)
        material.alpha = 0.45
      end
    end
    cache[key] = material
    material
  end

  def self.build_scene(data, base_name)
    model = Sketchup.active_model
    measured = data['measured']
    meshes = measured.is_a?(Hash) ? measured['meshes'] : nil
    unless meshes.is_a?(Array) && !meshes.empty?
      raise ServiceError, '图纸没有可导入的 3D 几何。请使用工作台导出的方案图集 PDF。'
    end

    style_key = (data['style_key'] || 'xinjie').to_s
    angle = (measured['angle'] || 0).to_f * Math::PI / 180.0
    ca = Math.cos(angle)
    sa = Math.sin(angle)
    floor_count = (data['floors'] || measured['floors'] || 1).to_i
    floor_count = 1 if floor_count < 1

    materials = {}
    object_count = 0
    face_count = 0
    skipped = 0

    model.start_operation('导入农房平面图 3D', true)
    begin
      root = model.entities.add_group
      root.name = "农房 3D · #{base_name}"
      level_groups = {}

      meshes.each do |group|
        begin
          raw_vertices = group['v']
          raw_faces = group['f']
          next unless raw_vertices.is_a?(Array) && raw_faces.is_a?(Array)
          next if raw_vertices.empty? || raw_faces.empty?

          points = raw_vertices.map do |vertex|
            x = vertex[0].to_f
            y = vertex[1].to_f
            z = vertex[2].to_f
            Geom::Point3d.new(
              (x * ca - y * sa) * METER_TO_INCH,
              (x * sa + y * ca) * METER_TO_INCH,
              z * METER_TO_INCH
            )
          end

          level = (group['level'] || 0).to_i
          parent = level_groups[level]
          unless parent
            parent = root.entities.add_group
            parent.name = level_label(level, floor_count)
            level_groups[level] = parent
          end

          component_name = group['name'].to_s
          sub = parent.entities.add_group
          sub.name = "#{name_prefix(level, floor_count)}_#{component_name}"
          material = material_for(model, style_key, group['mat'], materials)

          added = 0
          raw_faces.each do |indices|
            next unless indices.is_a?(Array) && indices.length >= 3
            valid = indices.all? do |index|
              index.is_a?(Numeric) && index.to_i >= 0 && index.to_i < points.length
            end
            next unless valid

            face_points = indices.map { |index| points[index.to_i] }
            face = nil
            begin
              face = sub.entities.add_face(face_points)
            rescue StandardError
              face = nil
            end
            if face
              face.material = material
              face.back_material = material
              added += 1
            else
              skipped += 1
            end
          end

          if added.zero?
            sub.erase!
          else
            object_count += 1
            face_count += added
          end
        rescue StandardError => error
          puts("[Farmhouse] 跳过构件组：#{error.message}")
          skipped += 1
        end
      end

      if object_count.zero?
        raise ServiceError, '未能从图纸中创建任何可用的面。'
      end
      model.commit_operation
    rescue Exception => error
      model.abort_operation
      raise error
    end

    UI.messagebox(
      "导入完成\n\n" \
      "风貌：#{style_key}\n" \
      "层数：#{floor_count}\n" \
      "构件组：#{object_count}\n" \
      "面数：#{face_count}\n" \
      "跳过：#{skipped}\n\n" \
      "提示：照片级效果图请使用配套的 farmhouse-plan-to-render（Web / CLI）或 Blender 插件。"
    )
  end

  unless file_loaded?(__FILE__)
    menu = UI.menu('Extensions').add_submenu('农房平面图转 3D')
    menu.add_item('导入平面图 PDF...') { FarmhousePlanTo3D.import_pdf }
    menu.add_separator
    menu.add_item('检查服务连接') { FarmhousePlanTo3D.check_service }
    menu.add_item('设置 3D 服务地址...') { FarmhousePlanTo3D.configure_service }
    menu.add_separator
    menu.add_item('使用说明 / 项目主页') { UI.openURL(DOCS_URL) }
    file_loaded(__FILE__)
  end
end
