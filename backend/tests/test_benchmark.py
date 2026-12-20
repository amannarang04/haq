from benchmark import run

def test_haq_benchmark_is_perfect_on_frozen_suite():
    result = run()
    assert result['haq']['correct'] == 30
    assert result['haq']['total'] == 30
    assert 'plain_llm' in result
