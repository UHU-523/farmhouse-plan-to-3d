# encoding: UTF-8
# SPDX-License-Identifier: MIT

require 'sketchup.rb'
require 'extensions.rb'

module FarmhousePlanTo3D
  unless file_loaded?(__FILE__)
    extension = SketchupExtension.new(
      '农房平面图转 3D',
      File.join(File.dirname(__FILE__), 'farmhouse_plan_to_sketchup', 'main')
    )
    extension.description = '从农房方案图集 PDF 导入整院、建筑、庭院、屋顶或单层模型，可选保留家具。需本机 3D 服务。'
    extension.version = '1.1.0'
    extension.creator = 'UHU-523'
    extension.copyright = 'MIT License'
    Sketchup.register_extension(extension, true)
    file_loaded(__FILE__)
  end
end
